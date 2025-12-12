from datetime import datetime
from . import db
from werkzeug.security import generate_password_hash, check_password_hash

# Association Table for Many-to-Many relationship between Orders and Dishes
order_items = db.Table('order_items',
    db.Column('order_id', db.Integer, db.ForeignKey('orders.id'), primary_key=True),
    db.Column('dish_id', db.Integer, db.ForeignKey('dishes.id'), primary_key=True),
    db.Column('quantity', db.Integer, default=1)
)

class User(db.Model):
    __tablename__ = 'users'
    id = db.Column(db.Integer, primary_key=True)
    username = db.Column(db.String(64), unique=True, nullable=False)
    email = db.Column(db.String(120), unique=True, nullable=False)
    password_hash = db.Column(db.String(128))
    
    # Role: 'visitor', 'customer', 'vip', 'manager', 'chef', 'delivery'
    role = db.Column(db.String(20), default='visitor')

    # User Settings
    address = db.Column(db.String(200))
    profile_pic = db.Column(db.String(255)) 
    
    # Financials
    wallet_balance = db.Column(db.Float, default=0.0)
    
    # Creative Features
    points = db.Column(db.Integer, default=0) # Loyalty Points

    # VIP Logic Tracking
    # not actual statistics
    # subject to reset once VIP is demoted
    total_spent = db.Column(db.Float, default=0.0)
    orders_count = db.Column(db.Integer, default=0) # For tracking order counts to promote as VIP when reaches 3+
    vip_orders_count = db.Column(db.Integer, default=0) # For "Free delivery every 3rd order"
    
    # Reputation System
    warnings = db.Column(db.Integer, default=0) # 3 warnings = Deregistered
    is_blacklisted = db.Column(db.Boolean, default=False)
    is_banned_from_kb = db.Column(db.Boolean, default=False) 
    
    # HR / Employee Specifics 
    salary = db.Column(db.Float, default=0.0)
    demotion_count = db.Column(db.Integer, default=0) # Fired if hits 2
    avg_rating = db.Column(db.Float, default=5.0) # For Chefs/Drivers
    rating_count = db.Column(db.Integer, default=0) # To calculate running average
    
    # Chef Profile Data
    specialty = db.Column(db.String(100), default="General Cuisine")
    bio = db.Column(db.Text, default="This chef has not written a bio yet.")
    
    # Relationships
    orders = db.relationship('Order', backref='customer', lazy='dynamic', foreign_keys='Order.customer_id')
    complaints_filed = db.relationship('Complaint', backref='filer', lazy='dynamic', foreign_keys='Complaint.filer_id')
    complaints_received = db.relationship('Complaint', backref='target', lazy='dynamic', foreign_keys='Complaint.target_id')

    def set_password(self, password):
        self.password_hash = generate_password_hash(password)
    
    def check_password(self, password):
        return check_password_hash(self.password_hash, password)

class Dish(db.Model):
    __tablename__ = 'dishes'
    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(100), nullable=False)
    description = db.Column(db.Text) # AI Generated description
    ingredients = db.Column(db.String(200)) # Input for AI
    price = db.Column(db.Float, nullable=False)
    image_url = db.Column(db.String(255))
    
    # Chef Management
    chef_id = db.Column(db.Integer, db.ForeignKey('users.id'))
    is_active = db.Column(db.Boolean, default=True) # Soft delete
    is_vip_only = db.Column(db.Boolean, default=False) # ADDED: VIP Exclusive
    
    rating_sum = db.Column(db.Float, default=0.0)
    rating_count = db.Column(db.Integer, default=0)
    
    @property
    def average_rating(self):
        return self.rating_sum / self.rating_count if self.rating_count > 0 else 0

class Order(db.Model):
    __tablename__ = 'orders'
    id = db.Column(db.Integer, primary_key=True)
    customer_id = db.Column(db.Integer, db.ForeignKey('users.id'))
    
    # Status Workflow: PENDING -> BIDDING -> ASSIGNED -> ON_ROUTE -> DELIVERED -> COMPLETED
    status = db.Column(db.String(20), default='PENDING') 
    
    total_amount = db.Column(db.Float)
    delivery_address = db.Column(db.String(200))
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    
    # VIP Perks Used
    discount_applied = db.Column(db.Float, default=0.0)
    is_free_delivery = db.Column(db.Boolean, default=False)
    
    # Delivery Info
    delivery_person_id = db.Column(db.Integer, db.ForeignKey('users.id'))
    winning_bid_amount = db.Column(db.Float, default=0.0)
    
    # Manager Override Memo 
    manager_memo = db.Column(db.String(200)) 
    
    # Track which chefs marked ready
    ready_chefs = db.Column(db.String(200), default="")

    # Driver Rating for this specific order
    driver_rating = db.Column(db.Float)
    driver_feedback = db.Column(db.Text)
    
    # Items
    items = db.relationship('Dish', secondary=order_items, backref=db.backref('in_orders', lazy='dynamic'))
    bids = db.relationship('Bid', backref='order', lazy='dynamic', cascade="all, delete-orphan")

class DeletionRequest(db.Model): # ✅ Point 9
    __tablename__ = 'deletion_requests'
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey('users.id'))
    reason = db.Column(db.Text)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    user = db.relationship('User', backref=db.backref('deletion_request', uselist=False))

class Bid(db.Model):
    __tablename__ = 'bids'
    id = db.Column(db.Integer, primary_key=True)
    order_id = db.Column(db.Integer, db.ForeignKey('orders.id'))
    delivery_person_id = db.Column(db.Integer, db.ForeignKey('users.id'))
    amount = db.Column(db.Float, nullable=False)
    status = db.Column(db.String(20), default='PENDING') # PENDING, ACCEPTED, REJECTED

class Complaint(db.Model):
    __tablename__ = 'complaints'
    id = db.Column(db.Integer, primary_key=True)
    filer_id = db.Column(db.Integer, db.ForeignKey('users.id'))
    target_id = db.Column(db.Integer, db.ForeignKey('users.id'))
    order_id = db.Column(db.Integer, db.ForeignKey('orders.id')) 
    description = db.Column(db.Text)
    
    # Logic: VIP complaints count x2 weight 
    weight = db.Column(db.Integer, default=1) 
    status = db.Column(db.String(20), default='OPEN') # OPEN, DISPUTED, UPHELD, DISMISSED
    is_disputed = db.Column(db.Boolean, default=False)
    dispute_text = db.Column(db.Text)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

# --- Compliment Table ---
class Compliment(db.Model):
    __tablename__ = 'compliments'
    
    id = db.Column(db.Integer, primary_key=True)
    filer_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False)
    target_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False)
    order_id = db.Column(db.Integer, db.ForeignKey('orders.id')) # ✅ Point 6
    description = db.Column(db.Text, nullable=False)
    weight = db.Column(db.Integer, default=1)  # 2 for VIP filers
    status = db.Column(db.String(20), default='PENDING')  # PENDING, APPROVED, REJECTED
    created_at = db.Column(db.DateTime, default=db.func.now())
    
    # Relationships
    filer = db.relationship('User', foreign_keys=[filer_id], backref='compliments_filed')
    target = db.relationship('User', foreign_keys=[target_id], backref='compliments_received')

class ForumThread(db.Model):
    __tablename__ = 'threads'
    id = db.Column(db.Integer, primary_key=True)
    author_id = db.Column(db.Integer, db.ForeignKey('users.id'))
    title = db.Column(db.String(100))
    body = db.Column(db.Text)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    
    # Moderation
    is_locked = db.Column(db.Boolean, default=False)
    
    author = db.relationship('User', backref='threads')
    comments = db.relationship('ForumComment', backref='thread', lazy='dynamic')

class ForumComment(db.Model):
    __tablename__ = 'comments'
    id = db.Column(db.Integer, primary_key=True)
    thread_id = db.Column(db.Integer, db.ForeignKey('threads.id'))
    author_id = db.Column(db.Integer, db.ForeignKey('users.id'))
    body = db.Column(db.Text)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    
    author = db.relationship('User', backref='comments')

    # --- Knowledge Base Table ---
class KnowledgeBase(db.Model):
    __tablename__ = 'knowledge_base'
    
    id = db.Column(db.Integer, primary_key=True)
    author_id = db.Column(db.Integer, db.ForeignKey('users.id')) # ✅ Track who wrote it
    keywords = db.Column(db.String(200), nullable=False)
    answer = db.Column(db.Text, nullable=False)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

class FlaggedAI(db.Model):
    __tablename__ = 'flagged_ai'
    id = db.Column(db.Integer, primary_key=True)
    question = db.Column(db.Text)
    answer = db.Column(db.Text)
    reason = db.Column(db.Text)
    kb_author_id = db.Column(db.Integer, nullable=True) # ✅ Track the culprit
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

class Review(db.Model):
    __tablename__ = 'reviews'
    
    id = db.Column(db.Integer, primary_key=True)
    dish_id = db.Column(db.Integer, db.ForeignKey('dishes.id'), nullable=False)
    order_id = db.Column(db.Integer, db.ForeignKey('orders.id')) # ✅ Link to specific order
    customer_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False)
    rating = db.Column(db.Integer, nullable=False)
    comment = db.Column(db.Text) # The text we will summarize
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    
    # Relationships
    dish = db.relationship('Dish', backref=db.backref('reviews', lazy='dynamic'))
    customer = db.relationship('User', backref='posted_reviews')