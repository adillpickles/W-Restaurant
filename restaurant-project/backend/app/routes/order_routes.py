from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity, verify_jwt_in_request
from app.models import db, User, Order, Dish, Review, Complaint, Bid # Added Review, Bid
from better_profanity import profanity

order_bp = Blueprint('orders', __name__)

def _get_current_user():
    """
    Helper function to fetch the current user based on JWT identity.
    """
    user_id_str = get_jwt_identity()  # Returns string
    if not user_id_str:
        return None
    user_id = int(user_id_str)  # Convert to int for database lookup
    return User.query.get(user_id)

@order_bp.route('/place', methods=['POST'])
@jwt_required()
def place_order():
    """
    Place an order for the current user.
    """
    user = _get_current_user()
    if not user:
        return jsonify({'error': 'User not found'}), 404
    
    # FIX: Block Staff from acting as Customers
    if user.role not in ['customer', 'vip']:
        return jsonify({'error': 'Your account is restricted. You cannot place orders.'}), 403
    
    data = request.json or {}
    items_data = data.get('items', [])  # List of {id, price}
    if not items_data:
        return jsonify({'error': 'Cart is empty'}), 400

    # Validate and collect dish IDs
    dish_ids = []
    for item in items_data:
        try:
            if 'id' in item:
                dish_ids.append(int(item['id']))
        except (TypeError, ValueError):
            return jsonify({'error': 'Invalid item ID format'}), 400

    if not dish_ids:
        return jsonify({'error': 'No valid item IDs provided'}), 400

    # 1. Fetch Unique Dishes from DB to check existence
    unique_ids = set(dish_ids)
    fetched_dishes = Dish.query.filter(Dish.id.in_(unique_ids)).all()
    
    # 2. Check if all items exist
    if len(fetched_dishes) != len(unique_ids):
        return jsonify({'error': 'One or more items not found in menu'}), 400
        
    # 3. Create a Lookup Map {id: DishObject}
    dish_map = {d.id: d for d in fetched_dishes}
    
    # 4. Reconstruct the full list PRESERVING QUANTITIES
    # If dish_ids is [1, 1, 2], this gives [Dish(1), Dish(1), Dish(2)]
    dishes = [dish_map[id] for id in dish_ids]

    # 5. Calculate Cart Total
    subtotal = sum(d.price for d in dishes)

    # 2. Discounts
    total_price = subtotal
    msg = ""
    
    # New User Deal: 50% off first order
    if user.orders_count == 0:
        total_price = subtotal * 0.50
        msg = " 🎉 50% New User Discount Applied!"
    elif user.role == 'vip':
        total_price = subtotal * 0.95

    # 3. RECKLESS CHECK
    # Managers are immune to reckless warnings (they run the place)
    if (user.wallet_balance or 0) < total_price and user.role != 'manager':
        user.warnings = (user.warnings or 0) + 1

        # VIP demotion if 2 warnings
        vip_demotion_message = ''
        demote_vip = False
        if user.role == 'vip' and user.warnings >= 2:
            demote_vip = True
            user.role = 'customer'
            user.warnings = 0

            # also reset VIP criteria statistics
            user.total_spent = 0.0
            user.orders_count = 0
            user.vip_orders_count = 0

            vip_demotion_message = "You are no longer VIP for having 2 warnings."

        # 3 Warnings -> Pending Ban (Not instant delete)
        if user.role == 'customer' and user.warnings >= 3:
            user.role = 'pending_ban' # New state
            
            # Create Deletion Request so Manager sees it in the list
            from app.models import DeletionRequest
            existing_req = DeletionRequest.query.filter_by(user_id=user.id).first()
            if not existing_req:
                # Create a system-generated deletion request
                sys_req = DeletionRequest(user_id=user.id, reason="SYSTEM AUTO-BAN: User exceeded 3 warnings (Reckless Behavior).")
                db.session.add(sys_req)

            db.session.commit()
            return jsonify({'error': 'Account suspended due to 3 warnings. Manager will review for deregistration.'}), 403
            
            # Cleanup Logic
            # 1. Cancel Bids (Safety check)
            Bid.query.filter_by(delivery_person_id=user.id).delete()
            # 2. Unassign Orders
            assigned_orders = Order.query.filter_by(delivery_person_id=user.id, status='ASSIGNED').all()
            for o in assigned_orders:
                o.status = 'BIDDING'
                o.delivery_person_id = None
                o.winning_bid_amount = 0.0
            # 3. Delete Pending Orders placed by this user
            my_orders = Order.query.filter_by(customer_id=user.id).filter(Order.status.in_(['PENDING', 'BIDDING'])).all()
            for o in my_orders:
                db.session.delete(o)
            
            db.session.commit()
            return jsonify({'error': 'Account deregistered due to excessive warnings (3+).'}), 403

        db.session.commit()

        return jsonify({
            'error': 'Insufficient Funds. Order Rejected.',
            'warning_issued': True,
            'current_warnings': user.warnings,
            'demote_vip': demote_vip,
            'message': 'You have received a warning for reckless ordering. '+vip_demotion_message
        }), 400

    # 4. Process Transaction
    user.wallet_balance = (user.wallet_balance or 0) - total_price
    user.total_spent = (user.total_spent or 0) + total_price
    user.orders_count += 1
    
    # NEW: Award Points (1 point per $1 spent)
    points_earned = int(total_price)
    user.points = (user.points or 0) + points_earned

    # Track amount of VIP orders, every 3 order -> 1 free delivery
    is_free = False
    vip_message = ''
    if user.role == 'vip':
        user.vip_orders_count += 1  # increment before 3-order check for clear logic
        # If this is the 3rd, 6th, 9th order... it is free delivery
        if user.vip_orders_count % 3 == 0:
            is_free = True
            vip_message = 'There will be no delivery fee for this order!'

    # don't let customer become VIP if they have outstanding complaints
    user_complaints = Complaint.query.filter_by(target_id=user.id, status="OPEN" or "DISPUTED").all()
    outstanding_complaints_count = len(user_complaints)
    
    if outstanding_complaints_count > 0:
        vip_message = 'Unfortunately, you can\'t be VIP since you have outstanding complaints.'

    # Spend > $100 -> become VIP
    # Place 3 or more orders -> become VIP
    if user.role == 'customer' and outstanding_complaints_count == 0:
        if user.total_spent > 100:
            user.role = 'vip'
            vip_message = 'Congratulations! You became a VIP after spending over $100!'
            user.warnings = 0 # reset warnings since new criteria apply
            user.vip_orders_count = 0
        if user.orders_count >= 3:
            user.role = 'vip'
            vip_message = 'Congratulations! You became a VIP for ordering 3 times!'
            user.warnings = 0 # reset warnings since new criteria apply
            user.vip_orders_count = 0

    # 6. Create Order
    new_order = Order(
        customer_id=user.id,
        total_amount=total_price,
        # Use user's saved address if not provided
        delivery_address=data.get('address') or user.address or 'Pickup',
        status='BIDDING',  # Goes to bidding queue immediately
        is_free_delivery=is_free
    )

    for d in dishes:
        new_order.items.append(d)

    db.session.add(new_order)
    db.session.commit()

    return jsonify({
        'message': 'Order placed successfully!' + msg,
        'vip_message': vip_message,
        'vip_orders_count': user.vip_orders_count,
        'order_id': new_order.id,
        'new_balance': user.wallet_balance,
        'vip_status': user.role == 'vip'
    }), 201

@order_bp.route('/warnings', methods=['GET'])
@jwt_required()
def get_warnings():
    """
    Get details of warnings (Upheld Complaints) against the user.
    """
    user = _get_current_user()
    if not user:
        return jsonify({'error': 'User not found'}), 404
        
    # Fetch UPHELD complaints where this user is the target
    complaints = Complaint.query.filter_by(target_id=user.id, status='UPHELD').order_by(Complaint.created_at.desc()).all()
    
    return jsonify([{
        'id': c.id,
        'reason': c.description,
        'date': c.created_at.strftime('%Y-%m-%d'),
        'weight': c.weight
    } for c in complaints])

@order_bp.route('/history', methods=['GET'])
@jwt_required()
def get_history():
    """
    Get the order history for the current user.
    ✅ UPDATED: Returns delivery_person_id and chef_id for Feedback logic.
    """
    user = _get_current_user()
    if not user:
        return jsonify({'error': 'User not found'}), 404

    # Fetch order history
    orders = Order.query.filter_by(customer_id=user.id).order_by(Order.created_at.desc()).all()
    return jsonify([{
        'id': o.id,
        # FIX: Only add delivery fee if it wasn't free
        'total': o.total_amount + (0 if o.is_free_delivery else (o.winning_bid_amount or 0)),
        'status': o.status,
        'date': o.created_at.strftime('%Y-%m-%d'),
        'delivery_person_id': o.delivery_person_id, # ✅ Needed for strict feedback
        'items': [{'id': i.id, 'name': i.name, 'chef_id': i.chef_id} for i in o.items] # ✅ Needed for strict feedback
    } for o in orders])

@order_bp.route('/rate_dish', methods=['POST'])
@jwt_required()
def rate_dish():
    """
    Rate a specific dish from a specific order.
    Updates Dish rating AND Chef rating.
    """
    data = request.json
    dish_id = data.get('dish_id')
    order_id = data.get('order_id')
    rating = data.get('rating')
    comment = data.get('comment', '').strip()

    if not dish_id or not rating or not order_id:
        return jsonify({'error': 'Dish ID, Order ID, and Rating required'}), 400
    
    if not (1 <= rating <= 5):
        return jsonify({'error': 'Rating must be between 1 and 5'}), 400

    if profanity.contains_profanity(comment):
        return jsonify({'error': 'Profanity detected! Please be nice!'}), 400

    current_user_id = int(get_jwt_identity())
    
    # 1. Verify the Order
    order = Order.query.filter_by(id=order_id, customer_id=current_user_id, status='DELIVERED').first()
    if not order:
        return jsonify({'error': 'Invalid order or order not delivered yet.'}), 400
        
    # 2. Verify Dish is in Order
    dish_in_order = next((item for item in order.items if item.id == dish_id), None)
    if not dish_in_order:
        return jsonify({'error': 'This dish was not in that order.'}), 400
        
    # 3. Check for Duplicate Review
    existing_review = Review.query.filter_by(order_id=order_id, dish_id=dish_id).first()
    if existing_review:
        return jsonify({'error': 'You have already rated this item for this order.'}), 400

    # 4. Create Review
    new_review = Review(
        dish_id=dish_id,
        order_id=order_id,
        customer_id=current_user_id,
        rating=rating,
        comment=comment
    )
    db.session.add(new_review)

    # 5. Update Dish Stats
    dish = Dish.query.get(dish_id)
    dish.rating_sum = (dish.rating_sum or 0) + rating
    dish.rating_count = (dish.rating_count or 0) + 1
    
    # 6. Update Chef Stats (Running Average)
    demotion_msg = ""
    if dish.chef_id:
        chef = User.query.get(dish.chef_id)
        if chef:
            # Formula: new_avg = ((old_avg * count) + new_rating) / (count + 1)
            current_total = (chef.avg_rating * chef.rating_count)
            chef.rating_count += 1
            chef.avg_rating = (current_total + rating) / chef.rating_count
            
            # AUTOMATIC DEMOTION LOGIC
            # Req: Chef with rating < 2 is demoted (lower salary); demoted twice = fired.
            if chef.avg_rating < 2.0:
                if chef.role == 'demoted_chef' or chef.demotion_count >= 1:
                    # Second Strike -> Fire
                    chef.role = 'fired'
                    chef.is_blacklisted = True
                    chef.salary = 0
                    demotion_msg = " (Chef has been FIRED due to low ratings)"
                elif chef.role == 'chef':
                    # First Strike -> Demote & Cut Pay
                    chef.role = 'demoted_chef'
                    chef.demotion_count += 1
                    chef.salary = chef.salary * 0.8 # 20% pay cut
                    chef.warnings = 0 # Reset warnings on demotion
                    demotion_msg = " (Chef has been DEMOTED due to low ratings)"

    db.session.commit()

    return jsonify({
        'message': 'Dish and Chef rated successfully!' + demotion_msg,
        'new_average': dish.average_rating
    })

@order_bp.route('/rate_driver', methods=['POST'])
@jwt_required()
def rate_driver():
    """
    Rate the delivery driver for a specific order.
    """
    data = request.json
    order_id = data.get('order_id')
    rating = data.get('rating')
    comment = data.get('comment', '').strip()
    
    if not order_id or not rating:
        return jsonify({'error': 'Order ID and Rating required'}), 400
        
    if not (1 <= rating <= 5):
        return jsonify({'error': 'Rating must be between 1 and 5'}), 400

    if profanity.contains_profanity(comment):
        return jsonify({'error': 'Profanity detected!'}), 400
        
    current_user_id = int(get_jwt_identity())
    
    # 1. Verify Order
    order = Order.query.filter_by(id=order_id, customer_id=current_user_id, status='DELIVERED').first()
    if not order:
        return jsonify({'error': 'Invalid order or not delivered.'}), 400
        
    # 2. Verify Driver Exists
    if not order.delivery_person_id:
        return jsonify({'error': 'No driver associated with this order.'}), 400
        
    # 3. Check Duplicate
    if order.driver_rating is not None:
        return jsonify({'error': 'You have already rated the driver for this order.'}), 400
        
    # 4. Update Order
    order.driver_rating = rating
    order.driver_feedback = comment
    
    # 5. Update Driver Stats
    driver = User.query.get(order.delivery_person_id)
    if driver:
        current_total = (driver.avg_rating * driver.rating_count)
        driver.rating_count += 1
        driver.avg_rating = (current_total + rating) / driver.rating_count
        
    db.session.commit()
    
    return jsonify({'message': 'Driver rated successfully!'})

@order_bp.route('/deposit', methods=['POST'])
@jwt_required()
def deposit_funds():
    """
    Customer deposits money into their wallet.
    """
    print("\n=== DEPOSIT REQUEST ===")
    
    user = _get_current_user()
    print(f"User: {user.username if user else 'None'}")
    
    if not user:
        return jsonify({'error': 'User not found'}), 404

    data = request.json or {}
    print(f"Request data: {data}")
    
    try:
        amount = float(data.get('amount', 0))
        print(f"Amount: {amount}")
    except (TypeError, ValueError) as e:
        print(f"Parse error: {e}")
        return jsonify({'error': 'Invalid amount format'}), 400

    if amount <= 0:
        print("Invalid amount (<=0)")
        return jsonify({'error': 'Invalid amount'}), 400

    print(f"Old balance: {user.wallet_balance}")
    user.wallet_balance = (user.wallet_balance or 0) + amount
    print(f"New balance: {user.wallet_balance}")
    
    db.session.commit()
    print("=== DEPOSIT SUCCESS ===\n")

    return jsonify({
        'message': f'Successfully deposited ${amount:.2f}',
        'new_balance': user.wallet_balance
    }), 200

@order_bp.route('/menu', methods=['GET'])
def get_public_menu():
    """
    Get all active dishes.
    If user is logged in: Sort by their most ordered items.
    If visitor: Sort by popularity.
    """
    try:
        # Check for optional JWT
        current_user_id = None
        try:
            verify_jwt_in_request(optional=True)
            current_user_id = get_jwt_identity()
        except Exception:
            pass

        # Fetch all active dishes
        dishes = Dish.query.filter_by(is_active=True).all()

        # Personalization Logic
        if current_user_id:
            # Get user's past orders
            past_orders = Order.query.filter_by(customer_id=int(current_user_id)).all()
            dish_counts = {}
            for o in past_orders:
                for item in o.items:
                    dish_counts[item.id] = dish_counts.get(item.id, 0) + 1
            
            # Sort: User favorites first, then global popularity
            dishes.sort(key=lambda x: (dish_counts.get(x.id, 0), x.rating_count), reverse=True)
        else:
            # Visitor: Sort by Popularity and Rating
            dishes.sort(key=lambda x: (x.rating_count, x.average_rating), reverse=True)

        # Return sorted list with Chef Details
        menu_data = []
        for d in dishes:
            # Fetch Chef Name and Rating
            chef_name = "Unknown Chef"
            chef_rating = 0.0
            chef_bio = ""
            chef_specialty = ""
            
            chef_profile_pic = "" # Default empty
            
            if d.chef_id:
                chef = User.query.get(d.chef_id)
                if chef:
                    chef_name = chef.username
                    chef_rating = chef.avg_rating
                    chef_bio = chef.bio
                    chef_specialty = chef.specialty
                    chef_profile_pic = chef.profile_pic # Fetch profile pic

            menu_data.append({
                'id': d.id,
                'name': d.name,
                'price': d.price,
                'description': d.description,
                'image_url': d.image_url,
                'rating': d.average_rating,
                'is_vip_only': d.is_vip_only or False,
                'chef_name': chef_name,
                'chef_rating': chef_rating,
                'chef_bio': chef_bio,
                'chef_specialty': chef_specialty,
                'chef_profile_pic': chef_profile_pic # Add to response
            })

        return jsonify(menu_data), 200
        
    except Exception as e:
        print(f"Menu fetch error: {e}")

        return jsonify({'error': 'An error occurred while fetching the menu', 'details': str(e)}), 500

@order_bp.route('/redeem_points', methods=['POST'])
@jwt_required()
def redeem_points():
    """
    Creative Feature: Redeem 100 points for $10 credit.
    """
    user = _get_current_user()
    if not user:
        return jsonify({'error': 'User not found'}), 404
        
    if (user.points or 0) < 100:
        return jsonify({'error': 'Insufficient points. You need 100 points to redeem.'}), 400
        
    # Deduct points, Add cash
    user.points -= 100
    user.wallet_balance += 10.0
    
    db.session.commit()
    
    return jsonify({
        'message': 'Successfully redeemed 100 points for $10!',
        'new_points': user.points,
        'new_balance': user.wallet_balance
    })