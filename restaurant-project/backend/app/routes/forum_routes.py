from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity, get_jwt
from app.models import db, User, ForumThread, ForumComment
from better_profanity import profanity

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
        'body': t.body,
        'comment_count': t.comments.count(),
        'created_at': t.created_at.isoformat()
    } for t in threads])

@forum_bp.route('/threads/<int:thread_id>', methods=['GET'])
def get_thread_detail(thread_id):
    """
    Get a single thread with all its comments.
    """
    thread = ForumThread.query.get_or_404(thread_id)
    
    comments = ForumComment.query.filter_by(thread_id=thread_id).order_by(ForumComment.created_at.asc()).all()
    
    return jsonify({
        'id': thread.id,
        'title': thread.title,
        'body': thread.body,
        'author': thread.author.username,
        'author_id': thread.author.id,
        'is_locked': thread.is_locked,
        'created_at': thread.created_at.isoformat(),
        'comments': [{
            'id': c.id,
            'body': c.body,
            'author': c.author.username,
            'author_id': c.author.id,
            'created_at': c.created_at.isoformat()
        } for c in comments]
    })

@forum_bp.route('/create_thread', methods=['POST'])
@jwt_required()
def create_thread():
    """
    Registered users can create threads.
    """
    user_id = int(get_jwt_identity())
    user = User.query.get(user_id)
    
    # Visitors cannot post (though they shouldn't have a token anyway)
    if user.role == 'visitor':
        return jsonify({'error': 'Visitors cannot post.'}), 403
        
    data = request.json

    if profanity.contains_profanity(data['title']) or profanity.contains_profanity(data['body']):
        return jsonify({'error': 'Profanity detected! Please be nice!'}), 403

    new_thread = ForumThread(
        title=data['title'],
        body=data['body'],
        author_id=user.id
    )
    
    db.session.add(new_thread)
    db.session.commit()
    return jsonify({'message': 'Thread created.', 'thread_id': new_thread.id})

@forum_bp.route('/threads/<int:thread_id>/comments', methods=['POST'])
@jwt_required()
def add_comment(thread_id):
    """
    Add a comment to a thread.
    """
    user_id = int(get_jwt_identity())
    user = User.query.get(user_id)
    
    if user.role == 'visitor':
        return jsonify({'error': 'Visitors cannot comment.'}), 403
    
    thread = ForumThread.query.get_or_404(thread_id)
    
    # Check if thread is locked
    if thread.is_locked:
        return jsonify({'error': 'This thread is locked. No new comments allowed.'}), 403
    
    data = request.json

    if profanity.contains_profanity(data['title'])  or profanity.contains_profanity(data['body']):
        return jsonify({'error': 'Profanity detected! Please be nice!'}), 403

    new_comment = ForumComment(
        thread_id=thread_id,
        author_id=user.id,
        body=data['body']
    )
    
    db.session.add(new_comment)
    db.session.commit()
    
    return jsonify({
        'message': 'Comment added.',
        'comment': {
            'id': new_comment.id,
            'body': new_comment.body,
            'author': new_comment.author.username,
            'author_id': new_comment.author.id,
            'created_at': new_comment.created_at.isoformat()
        }
    })

@forum_bp.route('/comments/<int:comment_id>', methods=['DELETE'])
@jwt_required()
def delete_comment(comment_id):
    """
    Delete a comment. Users can delete their own, managers can delete any.
    """
    user_id = int(get_jwt_identity())
    claims = get_jwt()
    user_role = claims.get('role')
    
    comment = ForumComment.query.get_or_404(comment_id)
    
    # Check permissions: must be author OR manager
    if comment.author_id != user_id and user_role != 'manager':
        return jsonify({'error': 'You can only delete your own comments.'}), 403
    
    db.session.delete(comment)
    db.session.commit()
    
    return jsonify({'message': 'Comment deleted.'})

@forum_bp.route('/moderate', methods=['POST'])
@jwt_required()
def moderate_thread():
    """
    Manager Logic: Lock, Unlock, or Delete threads.
    """
    claims = get_jwt()
    if claims.get('role') != 'manager':
        return jsonify({'error': 'Unauthorized'}), 403
        
    data = request.json
    thread = ForumThread.query.get(data['thread_id'])
    action = data['action'] # 'LOCK', 'UNLOCK', 'DELETE'
    
    if action == 'LOCK':
        thread.is_locked = True
        msg = 'Thread locked.'
    elif action == 'UNLOCK':
        thread.is_locked = False
        msg = 'Thread unlocked.'
    elif action == 'DELETE':
        db.session.delete(thread)
        msg = 'Thread deleted.'
        
    db.session.commit()
    return jsonify({'message': msg})