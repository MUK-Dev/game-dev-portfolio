# Unity Multiplayer System with Node.js Backend

A simple multiplayer system for Unity with Node.js WebSocket server. Handles player synchronization and door interactions.

## Architecture Overview

```
Unity Client ↔ WebSocket ↔ Node.js Server ↔ WebSocket ↔ Other Unity Clients
```

## Features

- ✅ WebSocket-based real-time communication
- ✅ Player position and rotation synchronization
- ✅ Smooth interpolation for remote players
- ✅ Networked door interactions
- ✅ Automatic player spawning
- ✅ Connection management and cleanup
- ✅ Server-authoritative game state

## Server Setup

### Prerequisites

- Node.js (v16 or higher)
- npm

### Installation

1. Navigate to the server directory:
```bash
cd server
```

2. Install dependencies:
```bash
npm install
```

3. Start the server:
```bash
npm start
```

For development with auto-restart:
```bash
npm run dev
```

The server will start on `ws://localhost:3000` by default.

### Configuration

You can modify these settings in `server.js`:

```javascript
const PORT = process.env.PORT || 3000;
const TICK_RATE = 20; // Server updates per second
const PLAYER_TIMEOUT = 30000; // 30 seconds before removing inactive players
```

## Unity Setup

### Required Packages

1. **NativeWebSocket** - Install via Unity Package Manager:
   - Add package from git URL: `https://github.com/endel/NativeWebSocket.git#upm`

2. **Newtonsoft.Json** - Install via Unity Package Manager:
   - Window → Package Manager → Add package by name: `com.unity.nuget.newtonsoft-json`

3. **Custom Inspector** (you already have this)

### Setup Steps

1. **Create Network Manager**:
   - Create an empty GameObject in your scene
   - Add `NetworkManager.cs` component
   - Configure:
     - Server URL: `ws://localhost:3000`
     - Send Rate: `20` (updates per second)
     - Interpolation Delay: `0.1`
     - Assign Local Player Prefab
     - Assign Remote Player Prefab

2. **Local Player Prefab**:
   - Create your player prefab
   - Add your existing `PlayerController.cs` OR use the example `NetworkPlayerController.cs`
   - Add a `CharacterController` component
   - Tag it appropriately

3. **Remote Player Prefab**:
   - Duplicate your local player prefab
   - Remove/disable the movement controller
   - Add `NetworkPlayer.cs` component
   - This prefab will be spawned for other players

4. **Door Setup**:
   - Create a door GameObject
   - Add `NetworkDoor.cs` component
   - Configure:
     - Door ID (auto-generated if empty)
     - Door Transform (the part that rotates)
     - Open Speed
     - Open/Closed Rotation
     - Interaction Distance
     - Interact Key

## Code Integration with Your Existing PlayerController

Since you have an existing `PlayerController.cs`, you need to make it network-aware:

### Option 1: Minimal Changes

Add this to your existing PlayerController:

```csharp
[Header("Network")]
[SerializeField, ReadOnly] private bool isLocalPlayer = true;

private void Update()
{
    if (!isLocalPlayer) return; // Only control if local player
    
    // Your existing update code...
}

public void SetIsLocalPlayer(bool local)
{
    isLocalPlayer = local;
    if (!isLocalPlayer)
    {
        // Disable local control for remote players
        SetCanMove(false);
    }
}
```

### Option 2: Use the NetworkPlayerController

- Use the provided `NetworkPlayerController.cs` as a starting point
- Adapt your existing movement code into it
- Keep your existing features like crouching, sprinting, ladder climbing

## Testing Locally

1. **Start the server**:
```bash
npm start
```

2. **Build and run Unity**:
   - Build your game
   - Run multiple instances
   - Each instance should connect and see other players

3. **Test in Editor + Build**:
   - Run one instance in Unity Editor
   - Run another as a build
   - They should connect and sync

## Network Message Types

### Client → Server

- `playerUpdate`: Player position and rotation
- `doorInteraction`: Door open/close request

### Server → Client

- `init`: Initial player ID and spawn position
- `existingPlayers`: List of players already in game
- `playerJoined`: New player connected
- `playerLeft`: Player disconnected
- `playerUpdate`: Other player's position update
- `doorStateChanged`: Door state changed

## Performance Tips

### Unity Side

1. **Send Rate**: Lower for slower-paced games (10-15), higher for fast-paced (20-30)
2. **Interpolation Delay**: Higher for choppy network (0.2), lower for LAN (0.05)
3. **Use Extrapolation**: For very fast movement, implement prediction

### Server Side

1. **Rate Limiting**: Add per-player rate limits to prevent spam
2. **Validation**: Validate player positions (speed checks, bounds)
3. **Spatial Partitioning**: For large games, only send updates for nearby players

## Common Issues

### Connection Fails

- Check firewall settings
- Verify server is running
- Check server URL in Unity (ws://localhost:3000)
- For LAN: Use local IP instead of localhost

### Player Not Spawning

- Check NetworkManager prefab assignments
- Verify console for errors
- Ensure server is sending 'init' message

### Choppy Movement

- Increase interpolation delay
- Lower send rate
- Check network latency
- Implement client-side prediction

### Doors Not Syncing

- Ensure door has unique DoorId
- Check NetworkManager is sending door interactions
- Verify server is broadcasting door state

## Production Deployment

### Server

1. **Use a hosting service**:
   - Heroku
   - DigitalOcean
   - AWS EC2
   - Render

2. **Use secure WebSocket (wss://)** for production

3. **Add authentication** to prevent unauthorized connections

4. **Add rate limiting** and DDoS protection

5. **Add logging and monitoring**

### Unity Client

1. **Update server URL** to production server
2. **Add reconnection logic** for network failures
3. **Add loading screens** during connection
4. **Add error handling** and user feedback

## Extending the System

### Add Player Names

**Server (`server.js`)**:
```javascript
class Player {
    constructor(id, ws, name) {
        this.id = id;
        this.name = name; // Add this
        // ... rest
    }
}
```

**Unity (`NetworkManager.cs`)**:
Add name field to `PlayerData` and send during init.

### Add Chat System

**Server**: Add a new message type for chat
**Unity**: Create a ChatManager that sends/receives chat messages

### Add Game State (Scores, Teams, etc.)

**Server**: Add a GameState class and sync it to clients
**Unity**: Create a GameStateManager to display it

## File Structure

```
project/
├── server/
│   ├── server.js           # Main server file
│   ├── package.json        # Dependencies
│   └── README.md
└── Unity/
    ├── Assets/
    │   ├── Scripts/
    │   │   ├── Network/
    │   │   │   ├── NetworkManager.cs
    │   │   │   ├── NetworkPlayer.cs
    │   │   │   ├── NetworkDoor.cs
    │   │   │   └── NetworkPlayerController.cs
    │   │   └── ... (your existing scripts)
    │   └── Prefabs/
    │       ├── LocalPlayer.prefab
    │       └── RemotePlayer.prefab
```

## License

MIT

## Support

For issues or questions, check:
- Unity Console for client errors
- Server terminal for server errors
- Network tab in browser dev tools (if testing WebSocket)
