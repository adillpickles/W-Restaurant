from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity, get_jwt
from app.models import db, User, Dish, KnowledgeBase, Order
from app.ai_services import generate_menu_description
from better_profanity import profanity

staff_bp = Blueprint('staff', __name__)


@staff_bp.route('/my_menu', methods=['GET'])
@jwt_required()
def get_my_menu():
    """
    Chef views ALL their dishes (Active and Inactive) to manage availability.
    """
    claims = get_jwt()
    # ✅ FIXED: Allow demoted_chef to view menu
    if claims.get('role') not in ['chef', 'demoted_chef']:
        return jsonify({'error': 'Unauthorized'}), 403

    current_user_id = int(get_jwt_identity())
    # FETCH ALL (Remove is_active=True filter so they can re-enable items)
    dishes = Dish.query.filter_by(chef_id=current_user_id).all()

    return jsonify([{
        'id': d.id,
        'name': d.name,
        'price': d.price,
        'rating': d.average_rating,
        'description': d.description,
        'is_vip_only': d.is_vip_only or False,
        'is_active': d.is_active  # ✅ Return status
    } for d in dishes])

@staff_bp.route('/kitchen_orders', methods=['GET'])
@jwt_required()
def get_kitchen_orders():
    """
    🔥 NEW: Live Kitchen Queue.
    Get active orders containing dishes made by this chef.
    """
    current_user_id = int(get_jwt_identity())
    
    # 1. Get this chef's dish IDs
    my_dishes = Dish.query.filter_by(chef_id=current_user_id).all()
    my_dish_ids = [d.id for d in my_dishes]
    
    # 2. Find active orders (Bidding, Assigned, On Route)
    # Added 'READY' to tracking list
    active_statuses = ['BIDDING', 'ASSIGNED', 'READY', 'ON_ROUTE']
    active_orders = Order.query.filter(Order.status.in_(active_statuses)).order_by(Order.created_at.asc()).all()
    
    kitchen_queue = []
    
    for order in active_orders:
        # Check if this order contains any of my dishes
        my_items_in_order = [item for item in order.items if item.id in my_dish_ids]
        
        if my_items_in_order:
            # Check if I have already marked it ready
            ready_list = order.ready_chefs.split(',') if order.ready_chefs else []
            i_am_ready = str(current_user_id) in ready_list

            kitchen_queue.append({
                'order_id': order.id,
                'status': order.status,
                'created_at': order.created_at.strftime('%H:%M'),
                'items': [item.name for item in my_items_in_order],
                'customer': order.customer.username,
                'i_am_ready': i_am_ready # ✅ Tell frontend I am ready
            })
            
    return jsonify(kitchen_queue)
@staff_bp.route('/history', methods=['GET'])
@jwt_required()
def get_chef_history():
    """Get past orders that included this chef's dishes."""
    current_user_id = int(get_jwt_identity())
    
    # Logic: Find orders containing dishes made by this chef
    my_dishes = Dish.query.filter_by(chef_id=current_user_id).all()
    my_dish_ids = [d.id for d in my_dishes]
    
    # Get Delivered orders
    orders = Order.query.filter_by(status='DELIVERED').order_by(Order.created_at.desc()).all()
    
    history = []
    for o in orders:
        # Check if order had my items
        if any(item.id in my_dish_ids for item in o.items):
             history.append({
                'id': o.id,
                'customer': o.customer.username,
                'customer_id': o.customer.id, # ✅ ADDED for feedback target
                'date': o.created_at.strftime('%Y-%m-%d'),
                'items': [i.name for i in o.items if i.id in my_dish_ids]
             })
    return jsonify(history)

@staff_bp.route('/mark_ready/<int:order_id>', methods=['POST'])
@jwt_required()
def mark_ready(order_id):
    """
    ✅ Point 2: Granular Chef Ready Logic.
    Order is only READY when ALL chefs involved have marked it.
    """
    claims = get_jwt()
    if claims.get('role') not in ['chef', 'demoted_chef']: return jsonify({'error': 'Unauthorized'}), 403
    
    current_chef_id = int(get_jwt_identity())
    order = Order.query.get(order_id)
    if not order: return jsonify({'error': 'Order not found'}), 404
    
    # 1. Identify all distinct chefs involved in this order
    chef_ids = set()
    for item in order.items:
        if item.chef_id: chef_ids.add(str(item.chef_id))
    
    # 2. Check if current chef is involved
    if str(current_chef_id) not in chef_ids:
        return jsonify({'error': 'You do not have dishes in this order.'}), 400
        
    # 3. Update ready_chefs list
    # stored as "1,2,5"
    current_ready = set(order.ready_chefs.split(',')) if order.ready_chefs else set()
    current_ready.add(str(current_chef_id))
    # Remove empty strings if any
    current_ready.discard('')
    order.ready_chefs = ",".join(current_ready)
    
    # 4. Check if ALL chefs are ready
    if current_ready.issuperset(chef_ids):
        order.status = 'READY'
        msg = "Order is fully COOKED and READY for pickup!"
    else:
        msg = "You marked your part ready. Waiting for other chefs."
        
    db.session.commit()
    return jsonify({'message': msg, 'status': order.status})

@staff_bp.route('/toggle_availability/<int:dish_id>', methods=['POST'])
@jwt_required()
def toggle_availability(dish_id):
    """
    Toggle a dish between Active (On Menu) and Inactive (Sold Out).
    """
    current_user_id = int(get_jwt_identity())
    dish = Dish.query.filter_by(id=dish_id, chef_id=current_user_id).first()
    
    if not dish:
        return jsonify({'error': 'Dish not found'}), 404
        
    dish.is_active = not dish.is_active
    db.session.commit()
    
    status = "Available" if dish.is_active else "Sold Out"
    return jsonify({'message': f'Dish marked as {status}'})


@staff_bp.route('/update_profile', methods=['POST'])
@jwt_required()
def update_profile():
    """Chef updates their bio and specialty."""
    current_user_id = int(get_jwt_identity())
    user = User.query.get(current_user_id)
    
    if user.role != 'chef':
        return jsonify({'error': 'Only chefs can have profiles.'}), 403
        
    data = request.json
    user.specialty = data.get('specialty', user.specialty)
    user.bio = data.get('bio', user.bio)
    
    db.session.commit()
    return jsonify({'message': 'Profile updated successfully!'})

@staff_bp.route('/add_dish', methods=['POST'])
@jwt_required()
def add_dish():
    """
    Chef creates a new dish.
    """
    claims = get_jwt()
    # ✅ FIXED: Allow demoted_chef to add dishes
    if claims.get('role') not in ['chef', 'demoted_chef']:
        return jsonify({'error': 'Unauthorized'}), 403

    data = request.json
    current_user_id = int(get_jwt_identity())

    if (profanity.contains_profanity(data['name']) or
            profanity.contains_profanity(data['ingredients']) or
            profanity.contains_profanity(data['description'])):
        return jsonify({'error': 'Profanity detected! Please be nice!'}), 403

    new_dish = Dish(
        name=data['name'],
        price=float(data['price']),
        ingredients=data.get('ingredients', ''),
        description=data.get('description', ''),
        chef_id=current_user_id,
        image_url=data.get('image_url', ''),
        is_vip_only=data.get('is_vip_only', False)  # NEW
    )

    db.session.add(new_dish)
    
    # new Auto-add to Knowledge Base
    # This lets the AI Chatbot know about the new dish immediately
    kb_entry = KnowledgeBase(
        keywords=f"{new_dish.name}, {new_dish.ingredients}, menu, dish",
        answer=f"Our {new_dish.name} is a delicious dish made with {new_dish.ingredients}. {new_dish.description} It costs ${new_dish.price}."
    )
    db.session.add(kb_entry)

    db.session.commit()

    return jsonify({'message': 'Dish added successfully.'})


@staff_bp.route('/generate_ai_description', methods=['POST'])
@jwt_required()
def ai_writer():
    """
    Implements Requirement: AI Menu Description Writer.
    Chef sends ingredients -> AI returns fancy text.
    """
    claims = get_jwt()
    # ✅ FIXED: Allow demoted_chef to use AI
    if claims.get('role') not in ['chef', 'demoted_chef']:
        return jsonify({'error': 'Unauthorized'}), 403

    data = request.json
    ingredients = data.get('ingredients', '')

    if not ingredients:
        return jsonify({'error': 'Ingredients required'}), 400

    # Calls logic from ai_services.py
    description = generate_menu_description(ingredients)

    return jsonify({'suggested_description': description})


# ==================== KNOWLEDGE BASE ====================

@staff_bp.route('/kb', methods=['GET'])
@jwt_required()
def get_kb():
    """Get all KB entries."""
    claims = get_jwt()
    # ✅ FIXED: Allow demoted personnel to access KB
    if claims.get('role') not in ['chef', 'delivery', 'demoted_chef', 'demoted_delivery', 'manager']:
        return jsonify({'error': 'Unauthorized'}), 403

    entries = KnowledgeBase.query.all()
    return jsonify([{
        'id': e.id,
        'keywords': e.keywords,
        'answer': e.answer
    } for e in entries])


@staff_bp.route('/kb', methods=['POST'])
@jwt_required()
def add_kb():
    """Add a new KB entry."""
    claims = get_jwt()
    # ✅ FIXED: Allow demoted personnel to add KB
    if claims.get('role') not in ['chef', 'delivery', 'demoted_chef', 'demoted_delivery', 'manager']:
        return jsonify({'error': 'Unauthorized'}), 403

    data = request.json
    if not data.get('keywords') or not data.get('answer'):
        return jsonify({'error': 'Keywords and Answer required'}), 400

    if (profanity.contains_profanity(data['keywords'])
            or profanity.contains_profanity(data['answer'])):
        return jsonify({'error': 'Profanity detected!'}), 400

    current_user_id = int(get_jwt_identity())
    user = User.query.get(current_user_id)
    # Check Ban Status
    if user.is_banned_from_kb:
        # Use 400 to prevent frontend auto-logout (which listens for 403)
        return jsonify({'error': 'You are banned from adding Knowledge Base entries.'}), 400
    new_entry = KnowledgeBase(
        keywords=data['keywords'],
        answer=data['answer'],
        author_id=current_user_id
    )
    db.session.add(new_entry)
    db.session.commit()
    return jsonify({'message': 'Knowledge Base updated.'})


@staff_bp.route('/remove_dish/<int:dish_id>', methods=['DELETE'])
@jwt_required()
def remove_dish(dish_id):
    """
    Chef disables a dish (Soft Delete).
    """
    claims = get_jwt()
    # ✅ FIXED: Allow demoted_chef to remove dishes
    if claims.get('role') not in ['chef', 'demoted_chef']:
        return jsonify({'error': 'Unauthorized'}), 403

    current_user_id = int(get_jwt_identity())

    # Find dish and ensure it belongs to this chef
    dish = Dish.query.filter_by(id=dish_id, chef_id=current_user_id).first()

    if not dish:
        return jsonify({'error': 'Dish not found or unauthorized'}), 404

    # Soft delete (set is_active to False)
    dish.is_active = False
    db.session.commit()

    return jsonify({'message': 'Dish removed from menu.'})


@staff_bp.route('/kb/<int:id>', methods=['DELETE'])
@jwt_required()
def delete_kb(id):
    """Delete a KB entry."""
    # FIX: Only Managers can delete KB entries
    current_user_id = int(get_jwt_identity())
    user = User.query.get(current_user_id)

    if user.role != 'manager':
        return jsonify({'error': 'Only Managers can delete Knowledge Base entries.'}), 403

    entry = KnowledgeBase.query.get(id)
    if entry:
        db.session.delete(entry)
        db.session.commit()
    return jsonify({'message': 'Entry deleted.'})