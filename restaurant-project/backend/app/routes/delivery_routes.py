from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity, get_jwt
from app.models import db, User, Order, Bid

delivery_bp = Blueprint('delivery', __name__)

@delivery_bp.route('/available', methods=['GET'])
@jwt_required()
def get_available_orders():
    """
    Get all orders that are currently waiting for bids.
    """
    claims = get_jwt()
    # ✅ FIXED: Allow demoted_delivery to access
    if claims.get('role') not in ['delivery', 'demoted_delivery']:
        return jsonify({'error': 'Unauthorized'}), 403
        
    # Find orders in 'BIDDING' status
    orders = Order.query.filter_by(status='BIDDING').all()
    
    # ✅ FIX: Handle deleted customers in available orders
    results = []
    for o in orders:
        # Check if customer exists to prevent crash
        customer_name = o.customer.username if o.customer else "Unknown (Account Deleted)"
        results.append({
            'id': o.id,
            'address': o.delivery_address,
            'total': o.total_amount,
            'customer': customer_name,
            'date': o.created_at.strftime('%Y-%m-%d %H:%M')
        })
    return jsonify(results)

@delivery_bp.route('/bid', methods=['POST'])
@jwt_required()
def submit_bid():
    """
    Driver submits a price to deliver an order.
    """
    claims = get_jwt()
    # ✅ FIXED: Allow demoted_delivery to bid
    if claims.get('role') not in ['delivery', 'demoted_delivery']:
        return jsonify({'error': 'Unauthorized'}), 403
        
    data = request.json
    order_id = data.get('order_id')
    amount = data.get('amount')
    
    # Check if order is still open
    order = Order.query.get(order_id)
    if not order or order.status != 'BIDDING':
        return jsonify({'error': 'Order not available for bidding.'}), 400
        
    current_user_id = int(get_jwt_identity())

    # FIX: Check if driver already bid on this order (Prevent Infinite Bidding)
    existing_bid = Bid.query.filter_by(order_id=order_id, delivery_person_id=current_user_id).first()
    if existing_bid:
        return jsonify({'error': 'You have already placed a bid on this order.'}), 400

    # Create Bid
    new_bid = Bid(order_id=order_id, delivery_person_id=current_user_id, amount=float(amount))
    db.session.add(new_bid)

    db.session.commit()
    return jsonify({'message': 'Bid submitted successfully. Waiting for Manager approval.'}), 201

@delivery_bp.route('/my_deliveries', methods=['GET'])
@jwt_required()
def my_deliveries():
    """
    Get active deliveries assigned to this driver.
    """
    claims = get_jwt()
    # ✅ FIXED: Allow demoted_delivery to see deliveries
    if claims.get('role') not in ['delivery', 'demoted_delivery']:
        return jsonify({'error': 'Unauthorized'}), 403
        
    current_user_id = int(get_jwt_identity())
    orders = Order.query.filter_by(delivery_person_id=current_user_id).all()
    
    results = []
    for o in orders:
        customer_name = o.customer.username if o.customer else "Unknown"
        results.append({
            'id': o.id,
            'address': o.delivery_address,
            'status': o.status,
            'pay': o.winning_bid_amount,
            'customer': customer_name,
            'customer_id': o.customer_id,
            'items': [{'id': i.id, 'name': i.name, 'chef_id': i.chef_id} for i in o.items]
        })
    return jsonify(results)

@delivery_bp.route('/update_status', methods=['POST'])
@jwt_required()
def update_status():
    """
    Workflow: ASSIGNED -> READY -> ON_ROUTE -> DELIVERED.
    """
    claims = get_jwt()
    # ✅ FIXED: Allow demoted_delivery to update status
    if claims.get('role') not in ['delivery', 'demoted_delivery']:
        return jsonify({'error': 'Unauthorized'}), 403
        
    data = request.json
    order = Order.query.get(data['order_id'])
    new_status = data['status']
    
    # Validation
    valid_flow = {
        'ASSIGNED': 'ON_ROUTE', # Fallback
        'READY': 'ON_ROUTE',    # Normal flow
        'ON_ROUTE': 'DELIVERED'
    }
    
    if order.status in valid_flow and valid_flow[order.status] == new_status:
        order.status = new_status
        db.session.commit()
        return jsonify({'message': f'Order status updated to {new_status}'})
    
    return jsonify({'error': 'Invalid status transition'}), 400