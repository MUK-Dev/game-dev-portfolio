// server.js - Node.js Multiplayer Game Server
const WebSocket = require('ws');
const { v4: uuidv4 } = require('uuid');

const PORT = process.env.PORT || 3000;
const TICK_RATE = 20; // Server updates per second
const PLAYER_TIMEOUT = 30000; // 30 seconds

// Server state
const server = new WebSocket.Server({ port: PORT });
const players = new Map();
const doors = new Map();

// Spawn positions for new players
const spawnPositions = [
  { x: 0, y: 0, z: 0 },
  { x: 5, y: 0, z: 0 },
  { x: -5, y: 0, z: 0 },
  { x: 0, y: 0, z: 5 },
  { x: 0, y: 0, z: -5 },
];

let spawnIndex = 0;

console.log(`WebSocket server started on port ${PORT}`);

// Player class
class Player {
  constructor(id, ws) {
    this.id = id;
    this.ws = ws;
    this.position = this.getSpawnPosition();
    this.rotation = { x: 0, y: 0, z: 0 };
    this.animState = {
      grounded: true,
      movement: 0,
    };
    this.lastUpdate = Date.now();
    this.isActive = true;
  }

  getSpawnPosition() {
    const spawn = spawnPositions[spawnIndex % spawnPositions.length];
    spawnIndex++;
    return { ...spawn };
  }

  updateTransform(position, rotation, animState) {
    this.position = position;
    this.rotation = rotation;
    this.animState = { ...animState };
    this.lastUpdate = Date.now();
  }

  toJSON() {
    return {
      playerId: this.id,
      position: this.position,
      rotation: this.rotation,
      animState: this.animState,
    };
  }
}

// Door class
class Door {
  constructor(id, isOpen = false) {
    this.id = id;
    this.isOpen = isOpen;
    this.lastInteractedBy = null;
  }

  toggle(playerId) {
    this.isOpen = !this.isOpen;
    this.lastInteractedBy = playerId;
  }

  setState(isOpen, playerId) {
    this.isOpen = isOpen;
    this.lastInteractedBy = playerId;
  }
}

// WebSocket connection handler
server.on('connection', (ws) => {
  const playerId = uuidv4();
  const player = new Player(playerId, ws);
  players.set(playerId, player);

  console.log(`Player ${playerId} connected. Total players: ${players.size}`);

  // Send initialization data to the new player
  sendToClient(ws, {
    type: 'init',
    data: JSON.stringify({
      playerId: playerId,
      position: player.position,
    }),
  });

  // Send existing players to the new player
  const existingPlayers = Array.from(players.values())
    .filter((p) => p.id !== playerId)
    .map((p) => p.toJSON());

  if (existingPlayers.length > 0) {
    sendToClient(ws, {
      type: 'existingPlayers',
      data: JSON.stringify({
        players: existingPlayers,
      }),
    });
  }

  // Notify other players about the new player
  broadcastToOthers(playerId, {
    type: 'playerJoined',
    data: JSON.stringify(player.toJSON()),
  });

  // Send current door states to new player
  doors.forEach((door) => {
    sendToClient(ws, {
      type: 'doorStateChanged',
      data: JSON.stringify({
        doorId: door.id,
        isOpen: door.isOpen,
        playerId: door.lastInteractedBy,
      }),
    });
  });

  // Handle incoming messages
  ws.on('message', (message) => {
    try {
      const data = JSON.parse(message);
      handleMessage(playerId, data);
    } catch (error) {
      console.error(`Error parsing message from ${playerId}:`, error);
    }
  });

  // Handle disconnection
  ws.on('close', () => {
    handleDisconnect(playerId);
  });

  ws.on('error', (error) => {
    console.error(`WebSocket error for player ${playerId}:`, error);
    handleDisconnect(playerId);
  });
});

// Message handler
function handleMessage(playerId, message) {
  const player = players.get(playerId);
  if (!player) return;

  switch (message.type) {
    case 'playerUpdate':
      handlePlayerUpdate(playerId, message.data);
      break;
    case 'doorInteraction':
      handleDoorInteraction(playerId, message.data);
      break;
    default:
      console.log(`Unknown message type: ${message.type}`);
  }
}

// Handle player transform updates
function handlePlayerUpdate(playerId, data) {
  const player = players.get(playerId);
  if (!player) return;

  const updateData = typeof data === 'string' ? JSON.parse(data) : data;

  // console.log(`Received update from player ${playerId}:`, updateData);

  player.updateTransform(
    updateData.position,
    updateData.rotation,
    updateData.animState,
  );

  // Broadcast to other players
  broadcastToOthers(playerId, {
    type: 'playerUpdate',
    data: JSON.stringify(player.toJSON()),
  });
}

// Handle door interactions
function handleDoorInteraction(playerId, data) {
  const doorData = typeof data === 'string' ? JSON.parse(data) : data;

  let door = doors.get(doorData.doorId);
  if (!door) {
    door = new Door(doorData.doorId, doorData.isOpen);
    doors.set(doorData.doorId, door);
  } else {
    door.setState(doorData.isOpen, playerId);
  }

  // Broadcast door state to all players
  broadcast({
    type: 'doorStateChanged',
    data: JSON.stringify({
      doorId: door.id,
      isOpen: door.isOpen,
      playerId: playerId,
    }),
  });

  console.log(
    `Door ${door.id} ${door.isOpen ? 'opened' : 'closed'} by player ${playerId}`,
  );
}

// Handle player disconnect
function handleDisconnect(playerId) {
  const player = players.get(playerId);
  if (!player) return;

  players.delete(playerId);

  console.log(
    `Player ${playerId} disconnected. Total players: ${players.size}`,
  );

  // Notify other players
  broadcastToOthers(playerId, {
    type: 'playerLeft',
    data: JSON.stringify({
      playerId: playerId,
    }),
  });
}

// Send message to specific client
function sendToClient(ws, message) {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(message));
  }
}

// Broadcast to all connected clients
function broadcast(message) {
  players.forEach((player) => {
    sendToClient(player.ws, message);
  });
}

// Broadcast to all clients except the sender
function broadcastToOthers(senderId, message) {
  players.forEach((player) => {
    if (player.id !== senderId) {
      sendToClient(player.ws, message);
    }
  });
}

// Cleanup inactive players
function cleanupInactivePlayers() {
  const now = Date.now();
  const timeout = PLAYER_TIMEOUT;

  players.forEach((player, playerId) => {
    if (now - player.lastUpdate > timeout) {
      console.log(`Removing inactive player ${playerId}`);
      handleDisconnect(playerId);
    }
  });
}

// Server tick for periodic updates and cleanup
setInterval(() => {
  cleanupInactivePlayers();
}, 5000); // Check every 5 seconds

// Graceful shutdown
process.on('SIGINT', () => {
  console.log('\nShutting down server...');

  // Notify all players
  broadcast({
    type: 'serverShutdown',
    data: JSON.stringify({
      message: 'Server is shutting down',
    }),
  });

  // Close all connections
  server.clients.forEach((client) => {
    client.close();
  });

  server.close(() => {
    console.log('Server shut down');
    process.exit(0);
  });
});

console.log('Multiplayer game server running...');
console.log('Press Ctrl+C to stop');
