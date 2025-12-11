from app import create_app, db
from app.models import User, Dish, Complaint, Order, Bid, ForumThread, ForumComment

app = create_app()

with app.app_context():
    print("Dropping old database...")
    db.drop_all()
    print("Creating new tables...")
    db.create_all()

    # --- 1. USERS ---
    # Manager
    mgr = User(username='ManagerWilliams', email='manager@w.com', role='manager')
    mgr.set_password('password')

    # Employees
    chef = User(username='ChefAngelo', email='chef@w.com', role='chef', salary=5000.0, avg_rating=4.8)
    chef.set_password('password')
    
    bad_chef = User(username='ChefGordon', email='gordon@w.com', role='demoted_chef', salary=4500.0, avg_rating=1.5)
    bad_chef.set_password('password')

    driver = User(username='DriverDave', email='dave@w.com', role='delivery', salary=3000.0, avg_rating=4.9)
    driver.set_password('password')

    bad_driver = User(username='DriverTom', email='tom@w.com', role='demoted_delivery', salary=2500.0, avg_rating=1.9)
    bad_driver.set_password('password')

    # Customers
    vip = User(username='JohnDoeVIP', email='john@test.com', role='vip', wallet_balance=500.00,
               total_spent=1200.00, orders_count=5, vip_orders_count=2)
    vip.set_password('password')

    # "Reckless" User (Low balance to trigger warning demo)
    broke_user = User(username='RecklessRob', email='rob@test.com', role='customer', wallet_balance=5.00,
                      warnings=2, orders_count=2, vip_orders_count=0)
    broke_user.set_password('password')

    db.session.add_all([mgr, chef, bad_chef, driver, bad_driver, vip, broke_user])
    db.session.commit()

    # --- 2. MENU (DISHES) ---
    d1 = Dish(name="Spicy Truffle Pasta", price=22.50, chef_id=chef.id, 
              description="Hand-crafted tagliatelle tossed in an aromatic black truffle infusion.", 
              ingredients="Pasta, Truffles, Chili, Cream", image_url="https://images.unsplash.com/photo-1555949258-eb67b1ef0ceb?auto=format&fit=crop&w=500&q=60")
    
    d2 = Dish(name="Gourmet Gold Burger", price=18.00, chef_id=chef.id,
              description="Wagyu beef patty with caramelized onions and 24k gold leaf.",
              ingredients="Wagyu Beef, Gold Leaf, Brioche Bun", image_url="https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=500&q=60")
    
    d3 = Dish(name="Burnt Toast (Do Not Order)", price=50.00, chef_id=bad_chef.id,
              description="Literally just burnt bread.",
              ingredients="Bread, Fire", image_url="https://images.unsplash.com/photo-1584776296906-6af761f60ca4?auto=format&fit=crop&w=500&q=60")

    db.session.add_all([d1, d2, d3])
    db.session.commit()

    # --- 3. DRAMA (COMPLAINTS) ---
    # Scenario: VIP complains about Driver. Driver disputes it. Manager needs to resolve.
    c1 = Complaint(filer_id=vip.id, target_id=driver.id, description="Driver threw the food at my door! Unacceptable.", 
                   weight=2, status='OPEN', is_disputed=True, dispute_text="The customer's dog attacked me! I dropped it in fear.")
    
    db.session.add(c1)
    
    # --- 4. FORUM THREADS ---
    t1 = ForumThread(author_id=vip.id, title="Best dish?", body="The Truffle Pasta is insane!")
    db.session.add(t1)
    db.session.commit()

    print("Database Seeded Successfully! You are ready for the demo.")