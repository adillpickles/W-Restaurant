from flask import Blueprint, request, jsonify
from app.ai_services import get_ai_chat_response
from app.models import db, Dish, Review, FlaggedAI
from app.ai_services import get_ai_chat_response, summarize_reviews # Updated import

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
        # Save to DB for Manager
        # ✅ FIX: Capture the reason sent from frontend
        reason = data.get('reason', 'No reason provided')
        kb_author_id = data.get('kb_author_id') # Passed from frontend if available
        flag = FlaggedAI(question=question, answer=answer, reason=reason, kb_author_id=kb_author_id)
        db.session.add(flag)
        db.session.commit()
        print(f"URGENT MANAGER REVIEW: Outrageous AI Answer.\nQ: {question}\nA: {answer}")
        return jsonify({'message': 'Response flagged for Manager review.'})
        
    return jsonify({'message': 'Rating submitted.'})

@ai_bp.route('/dish_summary/<int:dish_id>', methods=['GET'])
def get_dish_summary(dish_id):
    """
    Fetches text reviews for a dish and returns an AI summary.
    """
    # Get reviews with actual text
    reviews = Review.query.filter(Review.dish_id == dish_id, Review.comment != None, Review.comment != "").all()
    
    if not reviews:
        return jsonify({'summary': 'No written reviews yet. Be the first to review!'})
        
    # Extract text
    texts = [r.comment for r in reviews]
    
    # Generate Summary
    summary = summarize_reviews(texts)
    
    return jsonify({'summary': summary})