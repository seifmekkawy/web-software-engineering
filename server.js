const WebSocket = require("ws");
const { MongoClient } = require("mongodb");

// MongoDB connection string (local)
const uri = "mongodb://127.0.0.1:27017";
const client = new MongoClient(uri);

async function startServer() {
    await client.connect();
    const db = client.db("projectz");
    const chatCollection = db.collection("chat");

    const wss = new WebSocket.Server({ port: 8080 });
    console.log("WebSocket server running on ws://localhost:8080");

    // Helper to send JSON
    function sendJSON(ws, data) {
        ws.send(JSON.stringify(data));
    }

    wss.on("connection", async (ws) => {
        console.log("Client connected");

        // --- Send chat history to the new user ---
        const history = await chatCollection.find({}).sort({ _id: 1 }).toArray();
        sendJSON(ws, { type: "history", data: history });

        // --- Handle messages from clients ---
        ws.on("message", async (msg) => {
            const messageText = msg.toString();
            const messageObj = {
                text: messageText,
                timestamp: new Date(),
            };

            // store in DB
            await chatCollection.insertOne(messageObj);

            // broadcast to all connected clients
            wss.clients.forEach((client) => {
                if (client.readyState === WebSocket.OPEN) {
                    sendJSON(client, { type: "message", data: messageObj });
                }
            });
        });

        ws.on("close", () => console.log("Client disconnected"));
    });
}

startServer();
