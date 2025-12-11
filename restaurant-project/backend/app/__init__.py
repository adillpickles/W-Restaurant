from flask import Flask, jsonify, request
from flask_jwt_extended import JWTManager, verify_jwt_in_request, get_jwt_identity
from flask_sqlalchemy import SQLAlchemy
from flask_cors import CORS
from flask_jwt_extended import JWTManager
from config import Config

# Initialize Plugins
db = SQLAlchemy()
jwt = JWTManager()

def create_app(config_class=Config):
    app = Flask(__name__)
    app.config.from_object(config_class)

    # Initialize extensions with app context
    db.init_app(app)
    jwt.init_app(app)
    
    # JWT Error Handlers - Shows what's wrong with tokens
    @jwt.expired_token_loader
    def expired_token_callback(jwt_header, jwt_payload):
        print("JWT ERROR: Token expired!")
        return jsonify({'error': 'Token has expired'}), 401

    @jwt.invalid_token_loader
    def invalid_token_callback(error):
        print(f"\n=== JWT INVALID TOKEN ERROR ===")
        print(f"Error: {error}")
        print(f"Error type: {type(error)}")
        
        # Try to get more details
        import traceback
        print("Traceback:")
        traceback.print_exc()
        print("=== END ERROR ===\n")
        
        return jsonify({'error': 'Invalid token', 'message': str(error)}), 422

    @jwt.unauthorized_loader
    def missing_token_callback(error):
        print(f"JWT ERROR: Missing Authorization header - {error}")
        return jsonify({'error': 'Authorization header missing'}), 401
    
    CORS(app) # Allows React (Port 3000) to talk to Flask (Port 5000)

    # ✅ NEW: Instant Kill Switch (before_request)
    @app.before_request
    def check_blacklist():
        # Only check API routes
        if request.path.startswith('/api/'):
            # Skip public routes (Login, Register, Menu)
            if request.path.startswith('/api/auth') or request.path == '/api/orders/menu':
                return
            
            # Allow OPTIONS requests (CORS preflight)
            if request.method == 'OPTIONS':
                return

            try:
                verify_jwt_in_request()
                user_id = get_jwt_identity()
                
                # Import User locally to avoid circular imports
                from app.models import User
                user = User.query.get(int(user_id))
                
                if not user:
                    return jsonify({'error': 'User not found'}), 401
                    
                if user.is_blacklisted:
                    return jsonify({'error': 'ACCOUNT TERMINATED: You have been blacklisted/fired.'}), 403

            except Exception:
                # If JWT is invalid/missing, let the specific route handler deal with it (or 401)
                pass
            
    # Import and Register Blueprints (Routes)
    from app.routes.auth_routes import auth_bp
    from app.routes.order_routes import order_bp
    from app.routes.delivery_routes import delivery_bp
    from app.routes.manager_routes import manager_bp
    from app.routes.staff_routes import staff_bp
    from app.routes.forum_routes import forum_bp
    from app.routes.ai_routes import ai_bp
    from app.routes.feedback_routes import feedback_bp  # <-- Add this line

    app.register_blueprint(auth_bp, url_prefix='/api/auth')
    app.register_blueprint(order_bp, url_prefix='/api/orders')
    app.register_blueprint(delivery_bp, url_prefix='/api/delivery')
    app.register_blueprint(manager_bp, url_prefix='/api/manager')
    app.register_blueprint(staff_bp, url_prefix='/api/staff')
    app.register_blueprint(forum_bp, url_prefix='/api/forum')
    app.register_blueprint(ai_bp, url_prefix='/api/ai')
    app.register_blueprint(feedback_bp, url_prefix='/api/feedback')  # <-- Add this line

    return app