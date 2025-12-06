from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity
from app.models import db, User, Order, Dish

order_bp = Blueprint('orders', __name__)

@order_bp.route('/place', methods=['POST'])
@jwt_required()
def place_order():
    current_user_id = get_jwt_identity()['id']
    user = User.query.get(current_user_id)
    data = request.json
    
    # 1. Calculate Cart Total
    items_data = data.get('items', []) # List of {id, price}
    if not items_data:
        return jsonify({'error': 'Cart is empty'}), 400
        
    subtotal = sum(item['price'] for item in items_data)
    
    # 2. VIP Discount (5%) [cite: 983]
    total_price = subtotal
    if user.role == 'vip':
        total_price = subtotal * 0.95
        
    # 3. RECKLESS CHECK [cite: 999]
    # "If price > deposited money, reject and give warning"
    if user.wallet_balance < total_price:
        user.warnings += 1
        db.session.commit()
        return jsonify({
            'error': 'Insufficient Funds. Order Rejected.',
            'warning_issued': True,
            'current_warnings': user.warnings,
            'message': 'You have received a warning for reckless ordering.'
        }), 400
        
    # 4. Process Transaction
    user.wallet_balance -= total_price
    user.total_spent += total_price
    
    # 5. VIP Upgrade Logic [cite: 982]
    # "Spend > $100... become VIP"
    if user.role == 'customer' and user.total_spent > 100:
        user.role = 'vip'
        
    # 6. Create Order
    new_order = Order(
        customer_id=user.id,
        total_amount=total_price,
        delivery_address=data.get('address', 'Pickup'),
        status='BIDDING' # Goes to Bidding queue immediately
    )
    
    # Link dishes (simplified for demo)
    for item in items_data:
        dish = Dish.query.get(item['id'])
        if dish:
            new_order.items.append(dish)
            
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
    user_id = get_jwt_identity()['id']
    orders = Order.query.filter_by(customer_id=user_id).order_by(Order.created_at.desc()).all()
    
    return jsonify([{
        'id': o.id,
        'total': o.total_amount,
        'status': o.status,
        'date': o.created_at.strftime('%Y-%m-%d'),
        'items': [i.name for i in o.items]
    } for o in orders])