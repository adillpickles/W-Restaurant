from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity, get_jwt
from app.models import db, User, Complaint, Compliment

feedback_bp = Blueprint('feedback', __name__)

# Add CORS headers to all responses
@feedback_bp.after_request
def after_request(response):
    response.headers.add('Access-Control-Allow-Origin', 'http://localhost:3000')
    response.headers.add('Access-Control-Allow-Headers', 'Content-Type,Authorization')
    response.headers.add('Access-Control-Allow-Methods', 'GET,POST,PUT,DELETE,OPTIONS')
    response.headers.add('Access-Control-Allow-Credentials', 'true')
    return response

def _get_current_user():
    user_id = get_jwt_identity()
    return User.query.get(int(user_id))

# ==================== COMPLAINTS ====================

@feedback_bp.route('/file_complaint', methods=['POST'])
@jwt_required()
def file_complaint():
    """
    File a complaint against another user.
    - Customers/VIPs can complain about Chefs/Drivers
    - Chefs/Drivers can complain about Customers/VIPs
    - VIP complaints have 2x weight
    """
    user = _get_current_user()
    if not user:
        return jsonify({'error': 'User not found'}), 404
    
    # Only these roles can file complaints
    if user.role not in ['customer', 'vip', 'chef', 'delivery']:
        return jsonify({'error': 'You cannot file complaints'}), 403
    
    data = request.json or {}
    target_id = data.get('target_id')
    description = data.get('description', '').strip()
    
    if not target_id or not description:
        return jsonify({'error': 'Target user and description are required'}), 400
    
    if len(description) < 10:
        return jsonify({'error': 'Description must be at least 10 characters'}), 400
    
    # Verify target exists
    target = User.query.get(target_id)
    if not target:
        return jsonify({'error': 'Target user not found'}), 404
    
    # Can't complain about yourself
    if target_id == user.id:
        return jsonify({'error': 'You cannot file a complaint against yourself'}), 400
    
    # Validate complaint direction
    if user.role in ['customer', 'vip']:
        # Customers can only complain about staff
        if target.role not in ['chef', 'delivery']:
            return jsonify({'error': 'Customers can only complain about chefs or delivery personnel'}), 400
    elif user.role in ['chef', 'delivery']:
        # Staff can only complain about customers
        if target.role not in ['customer', 'vip']:
            return jsonify({'error': 'Staff can only complain about customers'}), 400
    
    # Create complaint with weight
    weight = 2 if user.role == 'vip' else 1
    
    new_complaint = Complaint(
        filer_id=user.id,
        target_id=target_id,
        description=description,
        weight=weight,
        status='OPEN'
    )
    
    db.session.add(new_complaint)
    db.session.commit()
    
    return jsonify({
        'message': 'Complaint filed successfully. A manager will review it shortly.',
        'complaint_id': new_complaint.id,
        'weight': weight
    }), 201

@feedback_bp.route('/my_complaints', methods=['GET'])
@jwt_required()
def get_my_complaints():
    """Get all complaints filed by the current user."""
    user = _get_current_user()
    if not user:
        return jsonify({'error': 'User not found'}), 404
    
    complaints = Complaint.query.filter_by(filer_id=user.id).order_by(Complaint.created_at.desc()).all()
    
    return jsonify([{
        'id': c.id,
        'target': c.target.username,
        'target_role': c.target.role,
        'description': c.description,
        'status': c.status,
        'weight': c.weight,
        'is_disputed': c.is_disputed,
        'dispute_text': c.dispute_text,
        'created_at': c.created_at.isoformat()
    } for c in complaints]), 200

@feedback_bp.route('/complaints_against_me', methods=['GET'])
@jwt_required()
def get_complaints_against_me():
    """Get all complaints filed against the current user."""
    user = _get_current_user()
    if not user:
        return jsonify({'error': 'User not found'}), 404
    
    complaints = Complaint.query.filter_by(target_id=user.id).order_by(Complaint.created_at.desc()).all()
    
    return jsonify([{
        'id': c.id,
        'filer': c.filer.username,
        'filer_role': c.filer.role,
        'description': c.description,
        'status': c.status,
        'weight': c.weight,
        'is_disputed': c.is_disputed,
        'dispute_text': c.dispute_text,
        'created_at': c.created_at.isoformat()
    } for c in complaints]), 200

@feedback_bp.route('/dispute_complaint/<int:complaint_id>', methods=['POST'])
@jwt_required()
def dispute_complaint(complaint_id):
    """Employee disputes a complaint filed against them."""
    user = _get_current_user()
    if not user:
        return jsonify({'error': 'User not found'}), 404
    
    complaint = Complaint.query.get(complaint_id)
    if not complaint:
        return jsonify({'error': 'Complaint not found'}), 404
    
    # Only the target can dispute
    if complaint.target_id != user.id:
        return jsonify({'error': 'You can only dispute complaints against you'}), 403
    
    # Can only dispute OPEN complaints
    if complaint.status != 'OPEN':
        return jsonify({'error': 'Can only dispute open complaints'}), 400
    
    data = request.json or {}
    dispute_text = data.get('dispute_text', '').strip()
    
    if not dispute_text or len(dispute_text) < 10:
        return jsonify({'error': 'Dispute explanation must be at least 10 characters'}), 400
    
    complaint.is_disputed = True
    complaint.dispute_text = dispute_text
    db.session.commit()
    
    return jsonify({'message': 'Dispute submitted. A manager will review it.'}), 200

# ==================== COMPLIMENTS ====================

@feedback_bp.route('/file_compliment', methods=['POST'])
@jwt_required()
def file_compliment():
    """
    File a compliment for another user.
    - Customers/VIPs can compliment Chefs/Drivers
    - Chefs/Drivers can compliment Customers/VIPs
    - VIP compliments have 2x weight
    """
    user = _get_current_user()
    if not user:
        return jsonify({'error': 'User not found'}), 404
    
    # Only these roles can file compliments
    if user.role not in ['customer', 'vip', 'chef', 'delivery']:
        return jsonify({'error': 'You cannot file compliments'}), 403
    
    data = request.json or {}
    target_id = data.get('target_id')
    description = data.get('description', '').strip()
    
    if not target_id or not description:
        return jsonify({'error': 'Target user and description are required'}), 400
    
    if len(description) < 10:
        return jsonify({'error': 'Description must be at least 10 characters'}), 400
    
    # Verify target exists
    target = User.query.get(target_id)
    if not target:
        return jsonify({'error': 'Target user not found'}), 404
    
    # Can't compliment yourself
    if target_id == user.id:
        return jsonify({'error': 'You cannot compliment yourself'}), 400
    
    # Validate compliment direction
    if user.role in ['customer', 'vip']:
        # Customers can only compliment staff
        if target.role not in ['chef', 'delivery']:
            return jsonify({'error': 'Customers can only compliment chefs or delivery personnel'}), 400
    elif user.role in ['chef', 'delivery']:
        # Staff can only compliment customers
        if target.role not in ['customer', 'vip']:
            return jsonify({'error': 'Staff can only compliment customers'}), 400
    
    # Create compliment with weight
    weight = 2 if user.role == 'vip' else 1
    
    new_compliment = Compliment(
        filer_id=user.id,
        target_id=target_id,
        description=description,
        weight=weight,
        status='PENDING'
    )
    
    db.session.add(new_compliment)
    db.session.commit()
    
    return jsonify({
        'message': 'Compliment submitted! A manager will review it.',
        'compliment_id': new_compliment.id,
        'weight': weight
    }), 201

@feedback_bp.route('/my_compliments', methods=['GET'])
@jwt_required()
def get_my_compliments():
    """Get all compliments filed by the current user."""
    user = _get_current_user()
    if not user:
        return jsonify({'error': 'User not found'}), 404
    
    compliments = Compliment.query.filter_by(filer_id=user.id).order_by(Compliment.created_at.desc()).all()
    
    return jsonify([{
        'id': c.id,
        'target': c.target.username,
        'target_role': c.target.role,
        'description': c.description,
        'status': c.status,
        'weight': c.weight,
        'created_at': c.created_at.isoformat()
    } for c in compliments]), 200

@feedback_bp.route('/compliments_for_me', methods=['GET'])
@jwt_required()
def get_compliments_for_me():
    """Get all compliments received by the current user."""
    user = _get_current_user()
    if not user:
        return jsonify({'error': 'User not found'}), 404
    
    compliments = Compliment.query.filter_by(target_id=user.id).order_by(Compliment.created_at.desc()).all()
    
    return jsonify([{
        'id': c.id,
        'filer': c.filer.username,
        'filer_role': c.filer.role,
        'description': c.description,
        'status': c.status,
        'weight': c.weight,
        'created_at': c.created_at.isoformat()
    } for c in compliments]), 200