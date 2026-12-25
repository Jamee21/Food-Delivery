from flask import Flask, request, jsonify
from flask_cors import CORS
import sqlite3

app = Flask(__name__)
CORS(app)

def get_db_connection():
    conn = sqlite3.connect('tasty_bites.db')
    conn.row_factory = sqlite3.Row
    return conn

# --- AUTO CREATE FOOD TABLE TAAKE ERROR NA AAYE ---
def setup_food_table():
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS food_items (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            category TEXT NOT NULL,
            price REAL NOT NULL,
            image_url TEXT,
            status TEXT DEFAULT 'Available'
        )
    ''')
    # Agar table khali hai toh 1-2 default items daal do
    count = cursor.execute('SELECT COUNT(*) FROM food_items').fetchone()[0]
    if count == 0:
        cursor.execute("INSERT INTO food_items (name, category, price, image_url, status) VALUES ('Mighty Zinger Burger', 'Fast Food', 650, 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=200', 'Available')")
        cursor.execute("INSERT INTO food_items (name, category, price, image_url, status) VALUES ('Beef Seekh Kabab', 'BBQ', 750, 'https://images.unsplash.com/photo-1626777553732-489634937748?w=200', 'Limited')")
    conn.commit()
    conn.close()

setup_food_table() # App start hote hi table check karega

@app.route('/')
def home():
    return "Tasty Bites Backend Server is Running Perfectly! 🚀"

# ============================================
# USERS & ORDERS APIs (Puranay Wale)
# ============================================
@app.route('/api/register', methods=['POST'])
def register():
    data = request.json
    try:
        conn = get_db_connection()
        conn.execute('INSERT INTO users (first_name, last_name, email, password) VALUES (?, ?, ?, ?)', 
                     (data.get('first_name'), data.get('last_name'), data.get('email'), data.get('password')))
        conn.commit()
        return jsonify({"success": True, "message": "Account kamyabi se ban gaya!"})
    except sqlite3.IntegrityError:
        return jsonify({"success": False, "message": "Ye Email pehle se registered hai!"}), 400
    finally:
        conn.close()

@app.route('/api/login', methods=['POST'])
def login():
    data = request.json
    conn = get_db_connection()
    user = conn.execute('SELECT * FROM users WHERE email = ? AND password = ?', (data.get('email'), data.get('password'))).fetchone()
    conn.close()
    if user:
        return jsonify({"success": True, "user": {"id": user['id'], "first_name": user['first_name'], "email": user['email']}})
    return jsonify({"success": False, "message": "Galt email ya password!"}), 401

@app.route('/api/place_order', methods=['POST'])
def place_order():
    data = request.json
    conn = get_db_connection()
    cursor = conn.cursor()
    try:
        user = cursor.execute('SELECT id FROM users WHERE email = ?', (data.get('user_email'),)).fetchone()
        if not user: return jsonify({"success": False, "message": "User nahi mila!"}), 404
        
        cursor.execute('INSERT INTO orders (user_id, total_amount, delivery_address, status) VALUES (?, ?, ?, "Pending")', 
                       (user['id'], data.get('total_amount'), data.get('delivery_address')))
        order_id = cursor.lastrowid
        
        for item in data.get('items'):
            cursor.execute('INSERT INTO order_items (order_id, product_name, price, quantity) VALUES (?, ?, ?, ?)', 
                           (order_id, item['name'], item['price'], item['quantity']))
        conn.commit()
        return jsonify({"success": True, "order_id": order_id})
    except Exception as e:
        return jsonify({"success": False, "message": str(e)}), 500
    finally:
        conn.close()

@app.route('/api/my_orders', methods=['POST'])
def my_orders():
    email = request.json.get('email')
    conn = get_db_connection()
    try:
        user = conn.execute('SELECT id FROM users WHERE email = ?', (email,)).fetchone()
        orders = conn.execute('SELECT * FROM orders WHERE user_id = ? ORDER BY id DESC', (user['id'],)).fetchall()
        orders_list = []
        for order in orders:
            items = conn.execute('SELECT product_name, quantity FROM order_items WHERE order_id = ?', (order['id'],)).fetchall()
            items_str = ", ".join([f"{item['product_name']} (x{item['quantity']})" for item in items])
            orders_list.append({"order_id": order['id'], "date": order['order_date'], "items": items_str, "total": order['total_amount'], "status": order['status']})
        return jsonify({"success": True, "orders": orders_list})
    finally:
        conn.close()

@app.route('/api/all_orders', methods=['GET'])
def all_orders():
    conn = get_db_connection()
    try:
        orders = conn.execute('SELECT orders.*, users.first_name, users.last_name FROM orders JOIN users ON orders.user_id = users.id ORDER BY orders.id DESC').fetchall()
        orders_list = []
        for order in orders:
            items = conn.execute('SELECT product_name, quantity FROM order_items WHERE order_id = ?', (order['id'],)).fetchall()
            items_str = ", ".join([f"{item['product_name']} (x{item['quantity']})" for item in items])
            orders_list.append({"order_id": order['id'], "customer": f"{order['first_name']} {order['last_name']}", "date": order['order_date'], "items": items_str, "total": order['total_amount'], "address": order['delivery_address'], "status": order['status']})
        return jsonify({"success": True, "orders": orders_list})
    finally:
        conn.close()

@app.route('/api/update_order', methods=['POST'])
def update_order():
    data = request.json
    conn = get_db_connection()
    try:
        conn.execute('UPDATE orders SET status = ? WHERE id = ?', (data.get('status'), data.get('order_id')))
        conn.commit()
        return jsonify({"success": True})
    finally:
        conn.close()

# ============================================
# FOOD MANAGEMENT APIs (NAYE!)
# ============================================
@app.route('/api/get_foods', methods=['GET'])
def get_foods():
    conn = get_db_connection()
    foods = conn.execute('SELECT * FROM food_items ORDER BY id DESC').fetchall()
    conn.close()
    return jsonify({"success": True, "foods": [dict(f) for f in foods]})

@app.route('/api/add_food', methods=['POST'])
def add_food():
    data = request.json
    conn = get_db_connection()
    try:
        conn.execute('INSERT INTO food_items (name, category, price, image_url, status) VALUES (?, ?, ?, ?, ?)',
                     (data.get('name'), data.get('category'), data.get('price'), data.get('image_url'), data.get('status')))
        conn.commit()
        return jsonify({"success": True, "message": "Food Item Added!"})
    except Exception as e:
        return jsonify({"success": False, "message": str(e)}), 500
    finally:
        conn.close()

@app.route('/api/delete_food', methods=['POST'])
def delete_food():
    food_id = request.json.get('id')
    conn = get_db_connection()
    try:
        conn.execute('DELETE FROM food_items WHERE id = ?', (food_id,))
        conn.commit()
        return jsonify({"success": True})
    finally:
        conn.close()

if __name__ == '__main__':
    app.run(debug=True, port=5000)