from flask import Blueprint, request, jsonify
from app.models import db, User
from flask_jwt_extended import create_access_token, jwt_required, get_jwt_identity
import re
from better_profanity import profanity

auth_bp = Blueprint('auth', __name__)

def validate_email(email):
    """
    Basic email validation.
    Checks for @ symbol and proper domain.
    """
    # Basic email pattern: something@something.something
    email_pattern = r'^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$'
    return re.match(email_pattern, email) is not None

def validate_password(password):
    """
    Basic password validation.
    Must be at least 6 characters.
    """
    return len(password) >= 6

@auth_bp.route('/register', methods=['POST'])
def register():
    data = request.json

    if profanity.contains_profanity(data['username']):
        return jsonify({'error': "Oops! Don't put bad words in your username!"}), 400
    
    # 1. Validate email format
    if not validate_email(data.get('email', '')):
        return jsonify({'error': 'Invalid email format. Please use a valid email address.'}), 400
    
    # 2. Validate password strength
    if not validate_password(data.get('password', '')):
        return jsonify({'error': 'Password must be at least 6 characters long.'}), 400
    
    # 3. Check username length
    if len(data.get('username', '')) < 3:
        return jsonify({'error': 'Username must be at least 3 characters long.'}), 400
    
    # 4. Blacklist Check
    existing = User.query.filter_by(email=data['email']).first()
    if existing and existing.is_blacklisted:
         return jsonify({'error': 'Registration denied: You are on the blacklist.'}), 403
         
    if existing:
        return jsonify({'error': 'Email already in use.'}), 400

    # 5. Create User
    # FIX: Set role to 'pending' so Manager must approve
    new_user = User(username=data['username'], email=data['email'].lower(), role='pending')
    new_user.set_password(data['password'])
    
    db.session.add(new_user)
    db.session.commit()
    
    return jsonify({'message': 'Registration successful! Please wait for Manager approval.'}), 201

@auth_bp.route('/login', methods=['POST'])
def login():
    data = request.json
    user = User.query.filter_by(email=data['email'].lower()).first()
    
    if not user or not user.check_password(data['password']):
        return jsonify({'error': 'Invalid credentials'}), 401
        
    # Check Blacklist/Fired Status
    if user.is_blacklisted:
        reason = "Account Terminated."
        if user.role == 'fired':
            reason = "You have been FIRED due to multiple demotions/complaints."
        elif user.role == 'deregistered':
            reason = "Account DEREGISTERED due to excessive warnings (3+)."
        return jsonify({'error': reason}), 403

    # FIX: Block Pending Users
    if user.role == 'pending':
        return jsonify({'error': 'Account pending Manager approval.'}), 403

    # Check Deregistration (3 Warnings)
    if user.role in ['customer', 'vip'] and user.warnings >= 3:
        user.is_blacklisted = True
        user.role = 'deregistered'
        db.session.commit()
        return jsonify({'error': 'Account deregistered due to 3 active warnings.'}), 403

    # ✅ FIXED: Generate Token with user ID as identity
    token = create_access_token(
        identity=str(user.id),  # ✅ String
        additional_claims={'role': user.role, 'username': user.username}
    )
    
    return jsonify({
        'token': token,
        'user': {
            'id': user.id,
            'role': user.role,
            'username': user.username,
            'wallet': user.wallet_balance,
            'warnings': user.warnings,
            'vip_status': user.role == 'vip',
            'vip_orders_count': user.vip_orders_count, # ADDED
            'points': user.points, # NEW
            'salary': user.salary,
            'rating': user.avg_rating    # Added
        }
    })

@auth_bp.route('/update_account', methods=['POST'])
@jwt_required()
def update_account():
    current_user_id = get_jwt_identity()
    user = User.query.get(int(current_user_id))
    
    data = request.json
    
    if 'username' in data and data['username']:
        if len(data['username']) < 3: return jsonify({'error': 'Username too short'}), 400
        user.username = data['username']
        
    if 'password' in data and data['password']:
        if len(data['password']) < 6: return jsonify({'error': 'Password too short'}), 400
        user.set_password(data['password'])

    # Delivery Address update (stored in user model? No, usually in Order, but we can add a default)
    # For this demo, we assume the user updates their "default" address which frontend sends on order.
    # We will just return success as "Address Updated" (Client side storage update)
        
    db.session.commit()
    return jsonify({'message': 'Account updated successfully', 'username': user.username})

@auth_bp.route('/delete_account', methods=['DELETE'])
@jwt_required()
def delete_account():
    current_user_id = get_jwt_identity()
    user = User.query.get(int(current_user_id))
    
    # Mock refund by setting balance to zero before deletion
    if user.wallet_balance > 0:
        user.wallet_balance = 0.0 # Mocking refund, preventing negative balance errors
    
    db.session.delete(user)
    db.session.commit()
    return jsonify({'message': 'Account deleted and balance cleared.'})