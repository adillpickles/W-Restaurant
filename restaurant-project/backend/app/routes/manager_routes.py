from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity
from app.models import db, User, Order, Bid, Complaint

manager_bp = Blueprint('manager', __name__)

# --- 1. DELIVERY ASSIGNMENT ---
@manager_bp.route('/pending_assignments', methods=['GET'])
@jwt_required()
def get_pending_bids():
    """
    View orders that have bids waiting for approval.
    """
    # In a real app check if role == 'manager'
    orders = Order.query.filter_by(status='BIDDING').all()
    result = []
    
    for o in orders:
        if o.bids.count() > 0:
            result.append({
                'order_id': o.id,
                'customer': o.customer.username,
                'bids': [{'id': b.id, 'driver': b.delivery_person_id, 'amount': b.amount} for b in o.bids]
            })
    return jsonify(result)

@manager_bp.route('/assign_driver', methods=['POST'])
@jwt_required()
def assign_driver():
    """
    Manager picks a winning bid.
    Rule: If winning bid is NOT the lowest, a memo is required.
    """
    data = request.json
    order = Order.query.get(data['order_id'])
    winning_bid = Bid.query.get(data['bid_id'])
    
    # 1. Find Lowest Bid
    all_bids = Bid.query.filter_by(order_id=order.id).all()
    lowest_amount = min([b.amount for b in all_bids])
    
    # 2. Check Memo Requirement
    if winning_bid.amount > lowest_amount and not data.get('memo'):
        return jsonify({'error': 'Justification Memo required for choosing a higher bid.'}), 400
        
    # 3. Assign
    order.status = 'ASSIGNED'
    order.delivery_person_id = winning_bid.delivery_person_id
    order.winning_bid_amount = winning_bid.amount
    order.manager_memo = data.get('memo', '')
    
    # 4. Cleanup Bids
    for bid in all_bids:
        bid.status = 'ACCEPTED' if bid.id == winning_bid.id else 'REJECTED'
        
    db.session.commit()
    return jsonify({'message': 'Driver Assigned Successfully.'})

# --- 2. HR MANAGEMENT (HIRE/FIRE/DEMOTE) ---
@manager_bp.route('/employees', methods=['GET'])
@jwt_required()
def get_employees():
    """
    List all Chefs and Drivers for performance review.
    """
    staff = User.query.filter(User.role.in_(['chef', 'delivery'])).all()
    return jsonify([{
        'id': u.id,
        'username': u.username,
        'role': u.role,
        'rating': u.avg_rating,
        'salary': u.salary,
        'demotions': u.demotion_count
    } for u in staff])

@manager_bp.route('/hr_action', methods=['POST'])
@jwt_required()
def hr_action():
    """
    Handle Promotions, Demotions, and Firing[cite: 1253].
    """
    data = request.json
    employee = User.query.get(data['employee_id'])
    action = data['action'] # 'DEMOTE', 'PROMOTE', 'FIRE'
    
    if action == 'DEMOTE':
        # Rule: Lower salary, check for firing condition
        employee.salary = employee.salary * 0.85 # 15% cut
        employee.demotion_count += 1
        
        # Rule: "A chef demoted twice is fired" [cite: 1374]
        if employee.demotion_count >= 2:
            employee.role = 'fired'
            employee.is_blacklisted = True
            msg = "Employee demoted twice and automatically FIRED."
        else:
            msg = "Employee demoted. Salary reduced."
            
    elif action == 'PROMOTE':
        # Rule: Bonus or Raise [cite: 1374]
        employee.salary = employee.salary * 1.10
        employee.demotion_count = 0 # Reset bad history on promotion
        msg = "Employee promoted. Salary increased."
        
    elif action == 'FIRE':
        employee.role = 'fired'
        employee.is_blacklisted = True
        employee.wallet_balance = 0 # "Clear deposit and close account" [cite: 1371]
        msg = "Employee fired."

    db.session.commit()
    return jsonify({'message': msg, 'new_role': employee.role})

# --- 3. REPUTATION MANAGEMENT ---
@manager_bp.route('/complaints', methods=['GET'])
@jwt_required()
def get_complaints():
    """
    Queue of open complaints.
    """
    complaints = Complaint.query.filter_by(status='OPEN').all()
    return jsonify([{
        'id': c.id,
        'filer': c.filer.username,
        'target': c.target.username,
        'description': c.description,
        'weight': c.weight, # VIPs show as 2
        'is_disputed': c.is_disputed,
        'dispute_text': c.dispute_text
    } for c in complaints])

@manager_bp.route('/resolve_complaint', methods=['POST'])
@jwt_required()
def resolve_complaint():
    """
    Manager decides outcome.
    """
    data = request.json
    complaint = Complaint.query.get(data['complaint_id'])
    decision = data['decision'] # 'UPHOLD', 'DISMISS'
    
    if decision == 'UPHOLD':
        complaint.status = 'UPHELD'
        target = User.query.get(complaint.target_id)
        # Rule: "Complaint is upheld -> target receives a warning" [cite: 1236]
        target.warnings += 1
        
        # Check Deregistration for Target
        if target.role in ['customer', 'vip'] and target.warnings >= 3:
            target.role = 'deregistered'
            target.is_blacklisted = True
            
    elif decision == 'DISMISS':
        complaint.status = 'DISMISSED'
        # Rule: "Complaints decided without merit -> filer receives warning" [cite: 1366]
        if data.get('punish_filer', False):
            filer = User.query.get(complaint.filer_id)
            filer.warnings += 1

    db.session.commit()
    return jsonify({'message': 'Complaint resolved.'})