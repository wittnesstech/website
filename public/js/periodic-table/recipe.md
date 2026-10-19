# Elemental Space Battle

a physics based sandbox game

## Game States

1. Selection of stuff for sandbox (elements/ groups/ metals, etc)
2. we put these balls in a space
3. the user now destroys them using a shotgun kind of weapon (cursor shoots)
4. victory screen / stats

## Ideas for interactions

```
Toroidal Space (Screen Wrap)

Objects exiting one edge of the playfield seamlessly reappear on the exact opposite side while preserving their velocity vector, angular momentum, and scale. This eliminates hard boundary walls and creates a continuous 2D space where long-range projectiles or fleeing entities constantly loop back into combat. Used in Asteroids and arena space combat to force continuous 360-degree situational awareness.

Elastic Vector Reflection (Ricochet)

Projectiles bounce off rigid bodies or boundaries by reflecting their incoming velocity vector across the surface normal, scaled by a coefficient of restitution (bounciness). Adjusting the angle of impact or velocity alters the outgoing trajectory, allowing players to bank shots around corners or off obstacles. Essential in Pong, Breakout, and bounce-heavy weapon systems.

Impact Velocity & Paddle Angle Transfer

The outgoing trajectory of a colliding projectile is modified by the velocity vector, spin, or contact point of the hit surface (such as moving paddle edges or rotating barriers). Hitting an object on the outer curve of a moving body imparts additional tangential speed and sharp directional offsets. Derived from Pong and pinball to allow dynamic deflection control rather than static bounces.

Ballistic Trajectories & Environmental Forces

Projectiles move along parabolic arcs governed by uniform gravity, atmospheric drag, and dynamic force vectors like fluctuating wind or directional gravity wells. Players must calculate launch angle, charge impulse power, and environmental resistance to land precision strikes. Made famous by Worms and Scorched Earth for tactical artillery mechanics.

Destructible Terrain & Radial Impulse Forces

Explosions generate a radial blast radius that applies outward physical force impulses to nearby rigid bodies while carving out collision geometry from destructible terrain. Near-miss impacts launch entities through the air and carve custom pits or pathways in the map. Fundamental to Worms and physics sandbox games to make the environment actively transformable.

Boid Flocking Behavior (Autonomous Swarms)

Individual entities (boids) adjust their steering acceleration using three local rules: cohesion (move toward neighbor center), separation (avoid crowding), and alignment (match group heading). Combined with a player-seeking steering force, this creates fluid, organic swarm dynamics for enemy groups without complex pathfinding. Widely used in Nova Drift and bullet-hell games for organic enemy waves.

Chain-Reaction Kinetic Splitting

Destroying a primary physics body spawns multiple smaller child fragments that inherit a fraction of the parent's momentum while receiving individual outward explosive impulses. Fragmented pieces act as new dynamic colliders that can trigger secondary explosions or collide with each other. Core to Asteroids and Geometry Wars to escalate screen chaos and threat density.
```