from flask import Flask, request, jsonify
from flask_cors import CORS

app = Flask(__name__)
CORS(app)

JSON_data_store = []

@app.route('/submit', methods=["POST"])
def receive_JSON():
    global JSON_data_store
    JSON_data = request.get_json()
    print(JSON_data)
    
    if not JSON_data:
        return jsonify({"error":"No JSON received"}), 400
    
    JSON_data_store.append(JSON_data)
    print(len(JSON_data_store))
    return jsonify({'status':'success', 'received':JSON_data}), 200

@app.route('/data', methods=["GET"])
def send_data():
    global JSON_data_store
    return jsonify(JSON_data_store), 200

if __name__ == "__main__":
    app.run(debug=True)