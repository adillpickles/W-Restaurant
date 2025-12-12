from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity
from app.models import db, User, Order, Bid, Complaint, Compliment, FlaggedAI

manager_bp = Blueprint('manager', __name__)

def _get_current_user():
    user_id = get_jwt_identity()
    return User.query.get(int(user_id))

# Helper to clean up banned user data
def cleanup_banned_user_assets(user_id):
    # 1. Cancel Bids by this user (Driver)
    Bid.query.filter_by(delivery_person_id=user_id).delete()
    
    # 2. Unassign Orders assigned to this user (Driver)
    assigned_orders = Order.query.filter_by(delivery_person_id=user_id, status='ASSIGNED').all()
    for o in assigned_orders:
        o.status = 'BIDDING'
        o.delivery_person_id = None
        o.winning_bid_amount = 0.0
        
    # 3. Delete Pending Orders placed by this user (Customer)
    # Only delete if they haven't been picked up/delivered yet
    my_orders = Order.query.filter_by(customer_id=user_id).filter(Order.status.in_(['PENDING', 'BIDDING'])).all()
    for o in my_orders:
        db.session.delete(o)

# ==================== DELIVERY ASSIGNMENT ====================

@manager_bp.route('/pending_assignments', methods=['GET'])
@jwt_required()
def get_pending_bids():
    """View orders that have bids waiting for approval."""
    orders = Order.query.filter_by(status='BIDDING').all()
    result = []
    
    for o in orders:
        if o.bids.count() > 0:
            # Handle deleted customer to prevent crash
            customer_name = o.customer.username if o.customer else "Unknown (Deleted)"
            
            result.append({
                'order_id': o.id,
                'customer': customer_name,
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
    
    # Find Lowest Bid
    all_bids = Bid.query.filter_by(order_id=order.id).all()
    lowest_amount = min([b.amount for b in all_bids])
    
    # Check Memo Requirement
    if winning_bid.amount > lowest_amount and not data.get('memo'):
        return jsonify({'error': 'Justification Memo required for choosing a higher bid.'}), 400

    # FIX: Check if customer can afford this bid (Prevent Negative Wallet)
    customer = order.customer
    
    # Handle deleted customer
    if customer:
        if not order.is_free_delivery and customer.wallet_balance < winning_bid.amount:
            return jsonify({
                'error': f'Customer cannot afford this delivery fee (${winning_bid.amount}). Balance: ${customer.wallet_balance}'
            }), 400
    else:
        # Optional: Prevent assignment if customer is gone, or allow it to clear the queue.
        # Allowing it for now, but noting it in memo.
        if not data.get('memo'):
             order.manager_memo = "Customer deleted during bidding."
        
    # Assign
    order.status = 'ASSIGNED'
    order.delivery_person_id = winning_bid.delivery_person_id
    order.winning_bid_amount = winning_bid.amount
    order.manager_memo = data.get('memo', '')

    # FIX: Deduct Delivery Fee
    # If the user does NOT have free delivery, charge them for this bid.
    if not order.is_free_delivery and order.customer:
        customer = order.customer
        # Note: This might drive balance negative if they didn't account for delivery
        # The requirements don't specify handling "Reckless" here, just at order placement.
        customer.wallet_balance -= winning_bid.amount
        customer.total_spent += winning_bid.amount

    # Cleanup Bids
    for bid in all_bids:
        bid.status = 'ACCEPTED' if bid.id == winning_bid.id else 'REJECTED'
        
    db.session.commit()
    return jsonify({'message': 'Driver Assigned Successfully.'})

# ==================== EMPLOYEE MANAGEMENT ====================

@manager_bp.route('/employees', methods=['GET'])
@jwt_required()
def get_employees():
    """Get all employees (chefs and delivery personnel)."""
    user = _get_current_user()
    if user.role != 'manager':
        return jsonify({'error': 'Manager access required'}), 403
    
    employees = User.query.filter(User.role.in_(['chef', 'delivery', 'demoted_chef', 'demoted_delivery'])).all()
    
    # ✅ NEW: Include salary in response
    return jsonify([{
        'id': e.id,
        'username': e.username,
        'email': e.email,
        'role': e.role,
        'salary': e.salary, # ✅ ADDED: Needed for frontend display
        'rating': round(e.avg_rating, 1),
        'warnings': e.warnings,
        'demotion_count': e.demotion_count,
        'is_blacklisted': e.is_blacklisted,
        # NEW: Count Approved Compliments
        'compliments_count': len([c for c in e.compliments_received if c.status == 'APPROVED'])
    } for e in employees]), 200

@manager_bp.route('/customers', methods=['GET'])
@jwt_required()
def get_customers():
    """Get all customers (for staff to file feedback)."""
    user = _get_current_user()
    
    # ✅ FIXED: Allow demoted personnel to see customers for filing feedback
    if user.role not in ['chef', 'delivery', 'demoted_chef', 'demoted_delivery', 'manager']:
        return jsonify({'error': 'Access denied'}), 403
    
    customers = User.query.filter(User.role.in_(['customer', 'vip'])).all()
    
    return jsonify([{
        'id': c.id,
        'username': c.username,
        'role': c.role
    } for c in customers]), 200

@manager_bp.route('/hire', methods=['POST'])
@jwt_required()
def hire_employee():
    """
    Manager creates a new employee account directly.
    """
    user = _get_current_user()
    if user.role != 'manager':
        return jsonify({'error': 'Unauthorized'}), 403
        
    data = request.json
    
    # Validation
    if len(data['username']) < 3:
        return jsonify({'error': 'Username too short (min 3)'}), 400
    if len(data['password']) < 6:
        return jsonify({'error': 'Password too short (min 6)'}), 400

    if User.query.filter_by(email=data['email']).first():
        return jsonify({'error': 'Email already exists'}), 400
        
    new_emp = User(
        username=data['username'],
        email=data['email'],
        role=data['role'], # 'chef' or 'delivery'
        salary=float(data['salary']),
        avg_rating=5.0
    )
    new_emp.set_password(data['password'])
    
    db.session.add(new_emp)
    db.session.commit()
    
    return jsonify({'message': 'Employee hired successfully.'})

@manager_bp.route('/promote/<int:user_id>', methods=['POST'])
@jwt_required()
def promote_employee(user_id):
    """Promote chef/delivery back to their role after demotion."""
    user = _get_current_user()
    if user.role != 'manager':
        return jsonify({'error': 'Manager access required'}), 403
    
    employee = User.query.get(user_id)
    if not employee:
        return jsonify({'error': 'Employee not found'}), 404
    
    if employee.role == 'demoted_chef':
        employee.role = 'chef'
        employee.warnings = 0
        db.session.commit()
        return jsonify({'message': f'{employee.username} promoted back to Chef'}), 200
    elif employee.role == 'demoted_delivery':
        employee.role = 'delivery'
        employee.warnings = 0
        db.session.commit()
        return jsonify({'message': f'{employee.username} promoted back to Delivery'}), 200
    else:
        return jsonify({'error': 'Employee is not demoted'}), 400

@manager_bp.route('/fire/<int:user_id>', methods=['POST'])
@jwt_required()
def fire_employee(user_id):
    """Fire an employee (blacklist them) with a reason."""
    user = _get_current_user()
    if user.role != 'manager':
        return jsonify({'error': 'Manager access required'}), 403
    
    data = request.json or {}
    reason = data.get('reason', '').strip()
    
    # NEW: Require a reason
    if not reason or len(reason) < 10:
        return jsonify({'error': 'Firing reason required (minimum 10 characters)'}), 400
    
    employee = User.query.get(user_id)
    if not employee:
        return jsonify({'error': 'Employee not found'}), 404
    
    if employee.role not in ['chef', 'delivery', 'demoted_chef', 'demoted_delivery']:
        return jsonify({'error': 'Can only fire employees'}), 400
    
    employee.is_blacklisted = True
    employee.role = 'fired'
    
    # NEW: Set salary to 0 when fired
    employee.salary = 0.0
    
    # FIX: Cleanup active bids/orders immediately
    cleanup_banned_user_assets(user_id)
    
    db.session.commit()
    
    #  NEW: Return message with reason
    return jsonify({
        'message': f'{employee.username} has been fired. Reason: {reason}'
    }), 200

@manager_bp.route('/update_salary', methods=['POST'])
@jwt_required()
def update_salary():
    """
    Manager manually updates (raises/cuts) an employee's salary.
    """
    user = _get_current_user()
    if user.role != 'manager':
        return jsonify({'error': 'Unauthorized'}), 403
        
    data = request.json
    employee_id = data.get('employee_id')
    new_salary = data.get('new_salary')
    
    if not employee_id or new_salary is None:
        return jsonify({'error': 'Missing ID or Salary'}), 400
        
    employee = User.query.get(employee_id)
    if not employee:
        return jsonify({'error': 'Employee not found'}), 404
        
    try:
        employee.salary = float(new_salary)
        db.session.commit()
        return jsonify({'message': f"Salary updated for {employee.username} to ${employee.salary}"})
    except ValueError:
        return jsonify({'error': 'Invalid salary format'}), 400
    
@manager_bp.route('/give_bonus/<int:employee_id>', methods=['POST'])
@jwt_required()
def give_bonus(employee_id):
    """
    Award a $100 bonus if the employee meets performance criteria.
    Criteria: Rating > 4.0 OR 3+ Approved Compliments.
    """
    user = _get_current_user()
    if user.role != 'manager':
        return jsonify({'error': 'Unauthorized'}), 403
        
    employee = User.query.get(employee_id)
    if not employee:
        return jsonify({'error': 'Employee not found'}), 404
        
    # Check Logic
    # 1. High Rating (> 4.0)
    high_rating = employee.avg_rating > 4.0
    
    # 2. Compliments (Count approved ones)
    # Note: We rely on the relationship backref 'compliments_received'
    approved_compliments = [c for c in employee.compliments_received if c.status == 'APPROVED']
    good_reputation = len(approved_compliments) >= 3
    
    if high_rating or good_reputation:
        employee.wallet_balance += 100.0
        db.session.commit()
        return jsonify({'message': f'SUCCESS: Sent $100 bonus to {employee.username}.'})
    else:
        return jsonify({'error': f'Employee not eligible (Rating: {employee.avg_rating:.1f}, Approved Compliments: {len(approved_compliments)}). Needs > 4.0 Rating or 3+ Compliments.'}), 400

# ==================== COMPLAINT MANAGEMENT ====================

@manager_bp.route('/complaints', methods=['GET'])
@jwt_required()
def get_all_complaints():
    """Manager views ALL complaints (not just OPEN ones)."""
    user = _get_current_user()
    if user.role != 'manager':
        return jsonify({'error': 'Manager access required'}), 403
    
    # Get ALL complaints, not just OPEN
    complaints = Complaint.query.order_by(Complaint.created_at.desc()).all()
    
    return jsonify([{
        'id': c.id,
        'filer': c.filer.username,
        'filer_role': c.filer.role,
        'target': c.target.username,
        'target_id': c.target_id,
        'target_role': c.target.role,
        'description': c.description,
        'status': c.status,
        'weight': c.weight,
        'is_disputed': c.is_disputed,
        'dispute_text': c.dispute_text,
        'created_at': c.created_at.isoformat()
    } for c in complaints]), 200

@manager_bp.route('/moderate', methods=['POST'])
@jwt_required()
def resolve_complaint():
    """Manager upholds or dismisses a complaint."""
    user = _get_current_user()
    if user.role != 'manager':
        return jsonify({'error': 'Manager access required'}), 403
    
    data = request.json or {}
    complaint_id = data.get('complaint_id')
    action = data.get('action')  # 'UPHOLD' or 'DISMISS'
    
    if action not in ['UPHOLD', 'DISMISS', 'MARK_FALSE']:
        return jsonify({'error': 'Action must be UPHOLD, DISMISS, or MARK_FALSE'}), 400

    complaint = Complaint.query.get(complaint_id)
    if not complaint:
        return jsonify({'error': 'Complaint not found'}), 404
    
    if complaint.status != 'OPEN':
        return jsonify({'error': 'Complaint already resolved'}), 400
    
    if action == 'UPHOLD':
        complaint.status = 'UPHELD'
        
        # Issue warnings to target based on complaint weight (VIP = 2x)
        target = complaint.target
        target.warnings += complaint.weight
        
        # Decrease rating based on complaint weight (0.1 for customer, 0.2 for VIP)
        rating_decrease = 0.1 * complaint.weight
        target.avg_rating = max(0.0, target.avg_rating - rating_decrease)  # Don't go below 0
        
        # FIXED: Check for consequences - include demoted roles
        if target.role in ['chef', 'delivery', 'demoted_chef', 'demoted_delivery']:
            # Employee warnings and rating checks
            should_demote = False
            demotion_reason = ''
            
            # Check if should demote due to warnings (3 warnings = demotion)
            if target.warnings >= 3:
                should_demote = True
                demotion_reason = 'warnings'
            
            # Check if should demote due to low rating (rating < 2.0 = demotion)
            if target.avg_rating < 2.0:
                should_demote = True
                if demotion_reason:
                    demotion_reason += ' and low rating'
                else:
                    demotion_reason = 'low rating'
            
            if should_demote:
                # FIXED: Check if already demoted OR demotion_count >= 1
                if target.role in ['demoted_chef', 'demoted_delivery'] or target.demotion_count >= 1:
                    # Second demotion = fire
                    target.is_blacklisted = True
                    target.role = 'fired'
                    cleanup_banned_user_assets(target.id)
                    msg = f'Complaint upheld. {target.username} has been fired (2nd demotion due to {demotion_reason}). Rating decreased by {rating_decrease:.1f}.'
                else:
                    # First demotion
                    target.demotion_count += 1
                    target.warnings = 0
                    if target.role == 'chef':
                        target.role = 'demoted_chef'
                    elif target.role == 'delivery':
                        target.role = 'demoted_delivery'
                    msg = f'Complaint upheld. {target.username} has been demoted (due to {demotion_reason}). Rating decreased by {rating_decrease:.1f}.'
            else:
                msg = f'Complaint upheld. Warning issued to {target.username} (weight: {complaint.weight}). Rating decreased by {rating_decrease:.1f}.'
        
        elif target.role in ['customer', 'vip']:
            # VIP Demotion Rule: 2 Warnings -> Demote to Customer, Clear Warnings
            if target.role == 'vip' and target.warnings >= 2:
                target.role = 'customer'
                target.warnings = 0

                # also reset VIP criteria statistics
                target.total_spent = 0.0
                target.orders_count = 0
                target.vip_orders_count = 0

                msg = f'Complaint upheld. VIP {target.username} has reached 2 warnings and is demoted to standard Customer. Rating decreased by {rating_decrease:.1f}.'
            
            # Standard Customer Rule: 3 Warnings -> Deregister
            elif target.warnings >= 3:
                # Blacklist customer
                target.is_blacklisted = True
                target.role = 'deregistered'
                cleanup_banned_user_assets(target.id)
                msg = f'Complaint upheld. {target.username} has been blacklisted (3 warnings). Rating decreased by {rating_decrease:.1f}.'
            else:
                msg = f'Complaint upheld. Warning issued to {target.username} (weight: {complaint.weight}). Rating decreased by {rating_decrease:.1f}.'
        else:
            msg = f'Complaint upheld. Warning issued (weight: {complaint.weight}). Rating decreased by {rating_decrease:.1f}.'
        
        db.session.commit()
        return jsonify({'message': msg}), 200
    
    elif action == 'DISMISS':
        complaint.status = 'DISMISSED'
        db.session.commit()
        return jsonify({'message': 'Complaint dismissed (No penalty).'}), 200

    elif action == 'MARK_FALSE':
        # Requirement: "Customers/delivery people whose complaints are decided to be without merit... receive one additional warning."
        complaint.status = 'DISMISSED'
        
        filer = complaint.filer
        filer.warnings += 1
        
        msg = f"Complaint marked as meritless. Warning issued to filer {filer.username}."
        
        # Check Deregistration logic for Filer (if they hit 3 warnings)
        if filer.role in ['customer', 'vip'] and filer.warnings >= 3:
            filer.is_blacklisted = True
            filer.role = 'deregistered'
            cleanup_banned_user_assets(filer.id)
            msg += " Filer has been deregistered (3 warnings)."
            
        db.session.commit()
        return jsonify({'message': msg}), 200

# ==================== COMPLIMENT MANAGEMENT ====================

@manager_bp.route('/compliments', methods=['GET'])
@jwt_required()
def get_all_compliments():
    """Manager views all compliments."""
    user = _get_current_user()
    if user.role != 'manager':
        return jsonify({'error': 'Manager access required'}), 403
    
    compliments = Compliment.query.order_by(Compliment.created_at.desc()).all()
    
    return jsonify([{
        'id': c.id,
        'filer': c.filer.username,
        'filer_role': c.filer.role,
        'target': c.target.username,
        'target_id': c.target_id,
        'target_role': c.target.role,
        'description': c.description,
        'status': c.status,
        'weight': c.weight,
        'created_at': c.created_at.isoformat()
    } for c in compliments]), 200

@manager_bp.route('/compliments/<int:compliment_id>/resolve', methods=['POST'])
@jwt_required()
def resolve_compliment(compliment_id):
    """
    Manager approves or rejects a compliment.
    If approved: adds +0.1 to target's rating (weighted by compliment weight).
    """
    user = _get_current_user()
    if user.role != 'manager':
        return jsonify({'error': 'Manager access required'}), 403
    
    compliment = Compliment.query.get(compliment_id)
    if not compliment:
        return jsonify({'error': 'Compliment not found'}), 404
    
    data = request.json or {}
    action = data.get('action')  # 'APPROVE' or 'REJECT'
    
    if action not in ['APPROVE', 'REJECT']:
        return jsonify({'error': 'Action must be APPROVE or REJECT'}), 400
    
    if action == 'APPROVE':
        compliment.status = 'APPROVED'
        
        # Boost target's rating
        target = compliment.target
        rating_boost = 0.1 * compliment.weight
        target.avg_rating = min(5.0, target.avg_rating + rating_boost)
        
        # ✅ FIX: Auto-Promote if rating recovers
        msg_suffix = ""
        if target.avg_rating >= 4.0:
            if target.role == 'demoted_chef':
                target.role = 'chef'
                target.demotion_count = 0 
                msg_suffix = " (Auto-Promoted back to Chef!)"
            elif target.role == 'demoted_delivery':
                target.role = 'delivery'
                msg_suffix = " (Auto-Promoted back to Delivery!)"

        db.session.commit()
        return jsonify({
            'message': f'Compliment approved! {target.username}\'s rating boosted.{msg_suffix}',
            'new_rating': round(target.avg_rating, 1)
        }), 200
        
    else:
        compliment.status = 'REJECTED'
        db.session.commit()
        return jsonify({'message': 'Compliment rejected'}), 200
    
# ==================== REGISTRATION MANAGEMENT ====================

@manager_bp.route('/stats', methods=['GET'])
@jwt_required()
def get_stats():
    """Get restaurant daily stats."""
    user = _get_current_user()
    if user.role != 'manager': return jsonify({'error': 'Unauthorized'}), 403
    
    # Calculate Total Earnings (Sum of all orders)
    total_revenue = db.session.query(db.func.sum(Order.total_amount)).scalar() or 0.0
    total_orders = Order.query.count()
    
    return jsonify({
        'revenue': total_revenue,
        'orders': total_orders
    })

@manager_bp.route('/pending_users', methods=['GET'])
@jwt_required()
def get_pending_users():
    """Get all users waiting for approval."""
    user = _get_current_user()
    if user.role != 'manager':
        return jsonify({'error': 'Manager access required'}), 403
    
    pending = User.query.filter_by(role='pending').all()
    
    return jsonify([{
        'id': u.id,
        'username': u.username,
        'email': u.email
    } for u in pending]), 200

@manager_bp.route('/flagged_ai', methods=['GET'])
@jwt_required()
def get_flagged_ai():
    """Get all flagged AI responses."""
    user = _get_current_user()
    if user.role != 'manager':
        return jsonify({'error': 'Manager access required'}), 403
    
    flags = FlaggedAI.query.order_by(FlaggedAI.created_at.desc()).all()
    return jsonify([{
        'id': f.id,
        'question': f.question,
        'answer': f.answer,
        'reason': f.reason,
        'kb_author_id': f.kb_author_id,
        'created_at': f.created_at.isoformat()
    } for f in flags]), 200

@manager_bp.route('/approve_user', methods=['POST'])
@jwt_required()
def approve_user():
    """Approve or Reject a pending user."""
    user = _get_current_user()
    if user.role != 'manager':
        return jsonify({'error': 'Manager access required'}), 403
    
    data = request.json
    target_user = User.query.get(data.get('user_id'))
    action = data.get('action') # 'APPROVE' or 'REJECT'
    
    if not target_user:
        return jsonify({'error': 'User not found'}), 404
        
    if target_user.role != 'pending':
        return jsonify({'error': 'User is not pending'}), 400
        
    if action == 'APPROVE':
        target_user.role = 'customer'
        db.session.commit()
        return jsonify({'message': f'User {target_user.username} approved as Customer.'}), 200
        
    elif action == 'REJECT':
        # Delete the account entirely so they can try again or just go away
        db.session.delete(target_user)
        db.session.commit()
        return jsonify({'message': 'User registration rejected and removed.'}), 200
        
    return jsonify({'error': 'Invalid action'}), 400

@manager_bp.route('/ban_kb_author/<int:user_id>', methods=['POST'])
@jwt_required()
def ban_kb_author(user_id):
    """Ban from KB only."""
    user = _get_current_user()
    if user.role != 'manager': return jsonify({'error': 'Unauthorized'}), 403
    
    target = User.query.get(user_id)
    if target:
        target.is_banned_from_kb = True
        db.session.commit()
        return jsonify({'message': f'User {target.username} banned from KB.'})
    return jsonify({'error': 'User not found'}), 404

@manager_bp.route('/deletion_requests', methods=['GET'])
@jwt_required()
def get_deletion_requests():
    """Get pending deletion requests."""
    user = _get_current_user()
    if user.role != 'manager': return jsonify({'error': 'Unauthorized'}), 403
    
    from app.models import DeletionRequest
    reqs = DeletionRequest.query.all()
    return jsonify([{'id': r.id, 'username': r.user.username, 'reason': r.reason, 'user_id': r.user_id} for r in reqs])

@manager_bp.route('/handle_deletion/<int:req_id>', methods=['POST'])
@jwt_required()
def handle_deletion(req_id):
    """Approve/Reject Deletion/Ban."""
    user = _get_current_user()
    if user.role != 'manager': return jsonify({'error': 'Unauthorized'}), 403
    
    from app.models import DeletionRequest
    req = DeletionRequest.query.get(req_id)
    action = request.json.get('action') # 'APPROVE', 'REJECT'
    
    if not req: return jsonify({'error': 'Request not found'}), 404
    
    target_user = req.user
    
    if action == 'APPROVE':
        # Clear funds (Mock Refund)
        target_user.wallet_balance = 0.0
        # If it was a ban request (3 warnings), blacklist them
        if target_user.role == 'pending_ban':
            target_user.role = 'deregistered'
            target_user.is_blacklisted = True
            cleanup_banned_user_assets(target_user.id)
        else:
            # Normal deletion
            # Clean up orders first to prevent ghost orders in bidding
            cleanup_banned_user_assets(target_user.id)
            db.session.delete(target_user)
            
        db.session.delete(req) # Remove request
        db.session.commit()
        return jsonify({'message': 'User account processed.'})
        
    elif action == 'REJECT':
        if target_user.role == 'pending_ban':
            # Reset warnings if manager shows mercy
            target_user.warnings = 0
            target_user.role = 'customer'
            
        db.session.delete(req)
        db.session.commit()
        return jsonify({'message': 'Request rejected/Dismissed.'})
        
@manager_bp.route('/swap_compliment_complaint', methods=['POST'])
@jwt_required()
def swap_compliment_complaint():
    """
    Requirement: One compliment can be used to cancel one complaint.
    """
    user = _get_current_user()
    if user.role != 'manager': return jsonify({'error': 'Unauthorized'}), 403
    
    data = request.json
    complaint_id = data.get('complaint_id')
    
    complaint = Complaint.query.get(complaint_id)
    if not complaint or complaint.status != 'OPEN':
        return jsonify({'error': 'Invalid complaint'}), 400
        
    target_id = complaint.target_id
    
    # Find an UNUSED approved compliment for this target
    # We treat 'APPROVED' compliments as "available to use"
    # To "use" it, we will mark it as 'REDEEMED' (New status)
    compliment = Compliment.query.filter_by(target_id=target_id, status='APPROVED').first()
    
    if not compliment:
        return jsonify({'error': 'No approved compliments available to redeem.'}), 400
        
    # Execute Swap
    complaint.status = 'DISMISSED'
    compliment.status = 'REDEEMED' # Mark as used so it can't be used again
    
    # Revert the rating boost from the compliment? 
    # Requirements don't specify, but usually "canceling" means they negate each other.
    # However, to keep it simple and rewarding: we just dismiss the complaint.
    
    db.session.commit()
    return jsonify({'message': 'SUCCESS: Compliment redeemed to dismiss complaint.'})

@manager_bp.route('/reset_warnings/<int:user_id>', methods=['POST'])
@jwt_required()
def reset_warnings(user_id):
    """Manager deletes warnings."""
    user = _get_current_user()
    if user.role != 'manager': return jsonify({'error': 'Unauthorized'}), 403
    target = User.query.get(user_id)
    target.warnings = 0
    db.session.commit()
    return jsonify({'message': 'Warnings reset.'})