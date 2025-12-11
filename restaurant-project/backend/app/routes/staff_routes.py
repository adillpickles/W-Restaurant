from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity, get_jwt
from app.models import db, User, Dish, KnowledgeBase
from app.ai_services import generate_menu_description
from better_profanity import profanity

staff_bp = Blueprint('staff', __name__)


@staff_bp.route('/my_menu', methods=['GET'])
@jwt_required()
def get_my_menu():
    """
    Chef views only their own dishes.
    """
    claims = get_jwt()
    # ✅ FIXED: Allow demoted_chef to view menu
    if claims.get('role') not in ['chef', 'demoted_chef']:
        return jsonify({'error': 'Unauthorized'}), 403

    current_user_id = int(get_jwt_identity())
    dishes = Dish.query.filter_by(chef_id=current_user_id, is_active=True).all()

    return jsonify([{
        'id': d.id,
        'name': d.name,
        'price': d.price,
        'rating': d.average_rating,
        'description': d.description,
        'is_vip_only': d.is_vip_only or False  # ✅ ADDED THIS
    } for d in dishes])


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

    new_entry = KnowledgeBase(
        keywords=data['keywords'],
        answer=data['answer']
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
