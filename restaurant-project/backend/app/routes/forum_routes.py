from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity, get_jwt
from app.models import db, User, ForumThread, ForumComment

forum_bp = Blueprint('forum', __name__)

@forum_bp.route('/threads', methods=['GET'])
def get_threads():
    """
    Publicly viewable threads.
    """
    threads = ForumThread.query.order_by(ForumThread.created_at.desc()).all()
    return jsonify([{
        'id': t.id,
        'title': t.title,
        'author': t.author.username,
        'is_locked': t.is_locked,
        'body': t.body
    } for t in threads])

@forum_bp.route('/create_thread', methods=['POST'])
@jwt_required()
def create_thread():
    """
    Registered Customers/VIPs only.
    """
    user_id = int(get_jwt_identity())
    user = User.query.get(user_id)
    
    # Visitors cannot post (though they shouldn't have a token anyway)
    if user.role == 'visitor':
        return jsonify({'error': 'Visitors cannot post.'}), 403
        
    data = request.json
    new_thread = ForumThread(
        title=data['title'],
        body=data['body'],
        author_id=user.id
    )
    
    db.session.add(new_thread)
    db.session.commit()
    return jsonify({'message': 'Thread created.'})

@forum_bp.route('/moderate', methods=['POST'])
@jwt_required()
def moderate_thread():
    """
    Manager Logic: Lock or Delete threads.
    """
    # ✅ FIXED: Get role from JWT claims
    claims = get_jwt()
    if claims.get('role') != 'manager':
        return jsonify({'error': 'Unauthorized'}), 403
        
    data = request.json
    thread = ForumThread.query.get(data['thread_id'])
    action = data['action'] # 'LOCK', 'DELETE'
    
    if action == 'LOCK':
        thread.is_locked = True
        msg = 'Thread locked.'
    elif action == 'DELETE':
        db.session.delete(thread)
        msg = 'Thread deleted.'
        
    db.session.commit()
    return jsonify({'message': msg})