from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity
from app.models import db, User, Dish
from app.ai_services import generate_menu_description

staff_bp = Blueprint('staff', __name__)

@staff_bp.route('/my_menu', methods=['GET'])
@jwt_required()
def get_my_menu():
    """
    Chef views only their own dishes.
    """
    current_user = get_jwt_identity()
    if current_user['role'] != 'chef':
        return jsonify({'error': 'Unauthorized'}), 403
        
    dishes = Dish.query.filter_by(chef_id=current_user['id'], is_active=True).all()
    
    return jsonify([{
        'id': d.id,
        'name': d.name,
        'price': d.price,
        'rating': d.average_rating, # Chef needs to see this to avoid demotion
        'description': d.description
    } for d in dishes])

@staff_bp.route('/add_dish', methods=['POST'])
@jwt_required()
def add_dish():
    """
    Chef creates a new dish.
    """
    current_user = get_jwt_identity()
    if current_user['role'] != 'chef':
        return jsonify({'error': 'Unauthorized'}), 403
        
    data = request.json
    
    new_dish = Dish(
        name=data['name'],
        price=float(data['price']),
        ingredients=data.get('ingredients', ''),
        description=data.get('description', ''),
        chef_id=current_user['id'],
        image_url=data.get('image_url', '')
    )
    
    db.session.add(new_dish)
    db.session.commit()
    
    return jsonify({'message': 'Dish added successfully.'})

@staff_bp.route('/generate_ai_description', methods=['POST'])
@jwt_required()
def ai_writer():
    """
    Implements Requirement: AI Menu Description Writer.
    Chef sends ingredients -> AI returns fancy text.
    """
    data = request.json
    ingredients = data.get('ingredients', '')
    
    if not ingredients:
        return jsonify({'error': 'Ingredients required'}), 400
        
    # Calls logic from ai_services.py
    description = generate_menu_description(ingredients)
    
    return jsonify({'suggested_description': description})