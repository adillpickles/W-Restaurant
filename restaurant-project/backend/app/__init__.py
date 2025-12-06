from flask import Flask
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
    CORS(app) # Allows React (Port 3000) to talk to Flask (Port 5000)

    # Import and Register Blueprints (Routes)
    # We will create these files in the next step
    from app.routes.auth_routes import auth_bp
    from app.routes.order_routes import order_bp
    from app.routes.delivery_routes import delivery_bp
    from app.routes.manager_routes import manager_bp
    from app.routes.staff_routes import staff_bp
    from app.routes.forum_routes import forum_bp
    from app.routes.ai_routes import ai_bp

    app.register_blueprint(auth_bp, url_prefix='/api/auth')
    app.register_blueprint(order_bp, url_prefix='/api/orders')
    app.register_blueprint(delivery_bp, url_prefix='/api/delivery')
    app.register_blueprint(manager_bp, url_prefix='/api/manager')
    app.register_blueprint(staff_bp, url_prefix='/api/staff')
    app.register_blueprint(forum_bp, url_prefix='/api/forum')
    app.register_blueprint(ai_bp, url_prefix='/api/ai')

    return app