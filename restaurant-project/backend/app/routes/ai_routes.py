from flask import Blueprint, request, jsonify
from app.ai_services import get_ai_chat_response

ai_bp = Blueprint('ai', __name__)

@ai_bp.route('/chat', methods=['POST'])
def chat():
    """
    Visitor Feature: Ask questions.
    Logic: Checks Local KB first, then falls back to LLM.
    """
    data = request.json
    question = data.get('question', '')
    
    if not question:
        return jsonify({'error': 'Question required'}), 400
        
    # Call the logic from ai_services.py
    response_data = get_ai_chat_response(question)
    
    # Front-end uses 'source' to decide if it needs to ask for a rating
    return jsonify(response_data)

@ai_bp.route('/rate_response', methods=['POST'])
def rate_response():
    """
    Requirement: Users can rate AI responses.
    If rating is 0 (Outrageous), flag for Manager.
    """
    data = request.json
    rating = data.get('rating')
    question = data.get('question')
    answer = data.get('answer')
    
    if rating == 0:
        # In a real app, save to a 'FlaggedAI' table
        # For this demo, we just log it
        print(f"URGENT MANAGER REVIEW: Outrageous AI Answer.\nQ: {question}\nA: {answer}")
        return jsonify({'message': 'Response flagged for Manager review.'})
        
    return jsonify({'message': 'Rating submitted.'})