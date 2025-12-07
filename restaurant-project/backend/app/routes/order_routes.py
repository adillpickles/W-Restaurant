from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity
from app.models import db, User, Order, Dish

order_bp = Blueprint('orders', __name__)

def _get_current_user():
    """
    Helper function to fetch the current user based on JWT identity.
    """
    ident = get_jwt_identity()
    user_id = ident.get('id') if isinstance(ident, dict) else ident
    if not user_id:
        return None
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

    # Fetch dishes from the database and ensure all requested items exist
    dishes = Dish.query.filter(Dish.id.in_(dish_ids)).all()
    if len(dishes) != len(set(dish_ids)):
        return jsonify({'error': 'One or more items not found'}), 400

    # 1. Calculate Cart Total [cite: 981]
    subtotal = sum(d.price for d in dishes)

    # 2. VIP Discount (5%) [cite: 983]
    total_price = subtotal
    if user.role == 'vip':
        total_price = subtotal * 0.95

    # 3. RECKLESS CHECK [cite: 999]
    # "If price > deposited money, reject and give warning"
    if (user.wallet_balance or 0) < total_price:
        user.warnings = (user.warnings or 0) + 1
        db.session.commit()
        return jsonify({
            'error': 'Insufficient Funds. Order Rejected.',
            'warning_issued': True,
            'current_warnings': user.warnings,
            'message': 'You have received a warning for reckless ordering.'
        }), 400

    # 4. Process Transaction [cite: 984]
    user.wallet_balance = (user.wallet_balance or 0) - total_price
    user.total_spent = (user.total_spent or 0) + total_price

    # 5. VIP Upgrade Logic [cite: 982]
    # "Spend > $100... become VIP"
    if user.role == 'customer' and user.total_spent > 100:
        user.role = 'vip'

    # 6. Create Order [cite: 985]
    new_order = Order(
        customer_id=user.id,
        total_amount=total_price,
        delivery_address=data.get('address', 'Pickup'),
        status='BIDDING'  # Goes to bidding queue immediately
    )

    for d in dishes:
        new_order.items.append(d)

    db.session.add(new_order)
    db.session.commit()

    return jsonify({
        'message': 'Order placed successfully! Delivery bidding started.',
        'order_id': new_order.id,
        'new_balance': user.wallet_balance,
        'vip_status': user.role == 'vip'
    }), 201

@order_bp.route('/history', methods=['GET'])
@jwt_required()
def get_history():
    """
    Get the order history for the current user.
    """
    user = _get_current_user()
    if not user:
        return jsonify({'error': 'User not found'}), 404

    # Fetch order history [cite: 986]
    orders = Order.query.filter_by(customer_id=user.id).order_by(Order.created_at.desc()).all()
    return jsonify([{
        'id': o.id,
        'total': o.total_amount,
        'status': o.status,
        'date': o.created_at.strftime('%Y-%m-%d'),
        'items': [i.name for i in o.items]
    } for o in orders])

@order_bp.route('/deposit', methods=['POST'])
@jwt_required()
def deposit_funds():
    """
    Customer deposits money into their wallet.
    """
    user = _get_current_user()
    if not user:
        return jsonify({'error': 'User not found'}), 404

    data = request.json or {}
    try:
        # Parse deposit amount [cite: 987]
        amount = float(data.get('amount', 0))
    except (TypeError, ValueError):
        return jsonify({'error': 'Invalid amount format'}), 400

    if amount <= 0:
        return jsonify({'error': 'Invalid amount'}), 400

    # Update wallet balance [cite: 988]
    user.wallet_balance = (user.wallet_balance or 0) + amount
    db.session.commit()

    return jsonify({
        'message': f'Successfully deposited ${amount:.2f}',
        'new_balance': user.wallet_balance
    }), 200

@order_bp.route('/menu', methods=['GET'])
def get_public_menu():
    """
    Get all active dishes (public endpoint - no auth required).
    Includes pagination for performance and excludes sensitive data for security.
    """
    try:
        # Pagination parameters
        page = request.args.get('page', 1, type=int)
        per_page = request.args.get('per_page', 10, type=int)

        # Fetch paginated dishes
        dishes = Dish.query.filter_by(is_active=True).paginate(page=page, per_page=per_page, error_out=False)

        # Return paginated results
        return jsonify({
            'dishes': [{
                'id': d.id,
                'name': d.name,
                'price': d.price,
                'description': d.description,
                'image_url': d.image_url,
                'rating': d.average_rating,
                # Exclude sensitive fields like `chef_id` if not necessary
            } for d in dishes.items],
            'total': dishes.total,
            'page': dishes.page,
            'pages': dishes.pages
        }), 200
    except Exception as e:
        return jsonify({'error': 'An error occurred while fetching the menu', 'details': str(e)}), 500