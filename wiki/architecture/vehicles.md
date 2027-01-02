---
title: "Vehicles"
type: architecture
summary: "Vehicle kinds, models near and far, traffic and overtaking, solid bodies, sinking, how one sits on two wheels, villagers on bicycles and scooters, stealing, the tank, boats, autocross cars, vintage cars, taxis, the view from the driver's seat, and how parked vehicles are placed."
updated: 2027-01-02
tracks: [src/entities/VehicleSystem.ts, src/entities/RoadNet.ts, src/entities/Overtaking.ts, src/entities/VehicleModels.ts, src/entities/ParkedFleet.ts, src/entities/Riders.ts, src/entities/Cockpit.ts, src/entities/Tank.ts, src/gameplay/Cannon.ts, src/entities/Damage.ts, src/gameplay/Taxi.ts, src/gameplay/Carjack.ts, src/entities/Wreckage.ts]
---

# Vehicles

- `VehicleSystem` owns every vehicle: specification, driving, traffic, police, number plates and what is drawn at which distance.
- `VehicleModels` builds the shapes: five car bodies, a Jawa motorbike, a Babetta moped, a bicycle, an electric scooter (kolobežka) and the [bus](bus-line-260.md).
- `ParkedFleet` plans what stands around: about 200 vehicles in Gajary, all of which can be taken. A town stops at 1,500 (`PARKED`); beyond that parking spaces stay empty, evenly. The boroughs have [thousands along the kerb](shopping-centres.md#cars-at-the-kerb) instead, which become vehicles only close by.

## Near and far

A full model is used within `settings.carDetail` metres (20, 34 or 60 by preset). Further away one instanced mesh per kind is
drawn, and nothing beyond 260 m. All plates share one texture, so hundreds of cars cost a single material.

## Wheels on the ground

`pose` asks `world.pavingHeight` under each wheel and lifts and tilts the vehicle, softly while it moves. Until 2026-12-25 everything stood at height 0 while pavements are drawn at 10 to 17 cm, so
bicycles were buried up to a third of the wheel. See [Paving](world-building.md#collisions-and-floors).

Rain and snow take grip from the player's car: it starts, brakes and turns more slowly, and slides on snow when it is fast. See [weather](weather.md).

## Traffic

`updateTrafficAI` leads cars and riders to and fro along named streets. They aim at a point a few metres ahead in their lane, so they hold it on long straight pieces: cars in the middle of
the right half, two-wheelers 0.7 m from the edge. Beside a [traffic island](../places/kovian-crossing.md#traffic-and-the-island) both lanes run further out. A rider who meets something at the edge keeps to the middle for a while; only when that does not help do they
turn back. Cars stop for a player nearby, riders only for one who stands in their way.

At junctions `RoadNet` leads on: streets joined where they meet, dead ends left out, so that cars turn into other streets instead of turning round on the verge. They meet the other lane where the two lanes cross, brake before the
bend and let whoever came first go. Whoever is stuck for long is put back into the lane. Measured on 2026-12-29 over 150 s with 18 cars: a corner of the car more than 0.4 m off the street for 1 % of the time instead of 10 %. `lanes` holds that.

Since 2026-12-25 cars also stop for any person standing in their lane (`people`, set each frame), not only for the player.

### Speeds and overtaking

Wishes of the user of 2026-12-28. `Overtaking.ts` holds the rules, without drawing.

- `paceOf` gives every vehicle a `pace` of its own: by its kind (tractor 6.8 m/s, van 10.6, Octavia 12.4), and up to 16 % more or less by its driver. The figures are a **guess**, kept near the limit of 50 km/h.
- Whoever comes up behind somebody slower follows them, and overtakes if it is worth it, if the street runs straight and wide enough for so long, and if nobody comes towards them, overtakes from behind or walks there (`wayFree`). If somebody
  comes after all before the two are side by side, they drop back.
- The [bus](bus-line-260.md#overtaking) follows the same rules.
- Directions are measured along the street, never along the vehicle's nose: the nose swings out when changing lanes, and at first the bus gave up every second frame because of that.

`closeStreets` empties the streets for the [tractor race](minigames.md#need-for-tractor). A vehicle with `puppet` is moved by somebody else, a rival or another [player](online.md): the traffic code leaves it alone and it cannot be stolen.

## Solid bodies

- `keepOff(x, z, r)` pushes a person out of every vehicle as an oriented box; `PlayerAndPeds.solid` asks it after the walls. Before that one walked through cars.
- `bump` handles two vehicles as rows of circles along their length. The lighter one gives way, a parked one has its handbrake on, the bus never moves.
- A moving vehicle that meets the player on foot throws them down (`runDown` in `main.ts`), harder with more speed.

## Water

`surface` lowers the wheels into [ponds and canals](nature.md#water). Where it is too deep the engine drowns: `sink` and `sunk` let the vehicle go down, `onSink` puts the player into the water, and
after half a minute out of sight the vehicle returns to a road. Bridges and pipes under roads carry everybody.

## Sitting on two wheels

`Seat` (from `VehicleSystem.riderSeat`) tells `Humanoid.mount` where saddle, grips and pegs are. Getting on takes 0.85 s (`MOUNTING`): beside it, a leg over the saddle, down. Feet are on pegs or pedals, the body leans with the
bend, and one foot goes to the ground when standing. A scooter is pushed off with one foot.

## Riders

`Riders` puts villagers on bicycles and scooters: a quarter of the number of villagers plus one, twelve at most, two in five on a scooter. They stay between about 25 and 190 m around the player; whoever is left behind
appears in another street, at least 95 m away, where nobody sees it. Each has a speed of their own. How many ride in the real village is a **guess**; that they are there is a wish of the user.

- **Stealing:** F within about 3 m pulls the rider off, see [throwing the driver out](#throwing-the-driver-out). They get up, run after the thief for 14 seconds and shout; about six in ten attack once the player gets off. It gives no star, like taking a car.
- **Knocking one down** with a vehicle does give a star, and the bicycle stays lying there, free to take.
- `BikeModel.grip` says where the hands belong. `Humanoid.holdOn` bends the arms until they are there, for any body height.
- The scooter goes 43 km/h although the law allows 25, or running would be faster. Its measures are those of a common model (1.1 m long, 8.5-inch tyres): estimated, not measured.

## Throwing the driver out

Wish of the user of 2026-12-29: whoever steals wants to see how. `manned` says whether somebody sits in a vehicle: riders, everything in traffic, the bus on its line, a patrol car whose crew has not got out. Then F starts `Carjack` instead of getting in at once.

- The player runs round the car to the driver's door (`wayRound`; the bus has it on the right, a wall there means the other door), opens it, pulls the driver out by the collar, throws them backwards on the street and gets in: about 2 seconds, one for a two-wheeler. Times are a **guess**.
- `Vehicle.held` keeps the vehicle standing meanwhile, `PlayerAndPeds.scene` takes the player over, and the camera swings round so that both are in the picture, unless the player looks elsewhere. Knocked down or carried off in between, it is broken off.
- The models have no doors that open: `hang` puts one of its own on hinges in front of a dark hole and takes it away again. Trucks and the bus get none.
- The driver gets up and runs after the thief like a robbed rider; an officer joins the [chase](people-and-play.md#arrest) (`Police.thrown`). Parked vehicles are empty and are entered at once. No star for a car or bicycle, as before; the reputation suffers.

## The tank

One stands by the bunker LV/147, a wish of the user of 2026-12-26; that there is one is **invented**. It is modelled on the Czechoslovak LT vz. 35, of the same army and time as the bunker. Its outer size follows the real one from general knowledge, not measured; it goes 45 km/h
instead of 34. Range, blast and loading time are a **guess**.

- `spec.tracks`: it turns on the spot, pushes cars aside and hardly gets damaged. `TankBody` moves links, wheels, turret and gun; the turret follows the look with a delay.
- `Cannon` flies the shell in small steps, so it cannot pass a wall; the red sight shows where it will land. Q or the left mouse button fires, on touch the 💥 button.
- **Hit:** `explode` in `main.ts`. `VehicleSystem.blast` throws vehicles aside; one that is hit directly or well blows up: `Toss` sends it into the air (light ones turn over and land on the roof), `Wreckage` lets wheels and panels fly and flames and smoke stand over it for 30 and 48 seconds.
  The wreck is replaced after a minute, out of sight. A driver in traffic flies out and lies there. Buildings, the bus and other players stay whole.
- **People** within 5.5 m fly through the air (`PlayerAndPeds.fling`); who stood within 2.8 m stays dead (`lost`): the ambulance takes them away, and once nobody looks somebody else walks about at their home. The others get up or are fetched. Everyone within earshot scatters,
  each their own way. Wish of the user of 2026-12-29; no blood. Children only run, animals only take fright. Officers stay down as well since 2026-12-30.
- **Police:** one star for taking it, two for a shot, three for a hit, four for a police car.
- Online the others see the tank, but not its turret or its shells.

There is also a [helicopter](helicopter.md).

## Boats

Motorboat (52 km/h) and fishing boat (22 km/h) on the [Morava](../places/morava.md); speeds and handling are a **guess**.

- `spec.boat`: steered by `steerBoat`. No brakes, it slides on, turns only while the screw pushes or it moves, and drifts with the current. The bank stops it; ordinary vehicles still [sink](#water).
- From the water one can climb into a boat and into nothing else. Getting out looks for a jetty first, then the bank, else one swims (`ashore` in `main.ts`).
- `float` lifts bow and stern; `Wake` leaves foam. The player sits at the wheel or the tiller (`riderSeat`).

## Autocross cars

`Racers` builds the buggy and strips a Felicia of its glass and lamps. `spec.dirt` gives grip on clay, where everything else slides, and dust. On humps and the embankment `hop` lets any vehicle leave the ground, and it lies along the slope when it is down.

## Vintage cars and taxis

Wishes of the user of 2026-12-28.

- **Vintage cars** (`tourer`, `saloon`, `beetle`, `hvan`) become vehicles when they are stolen from the [Fičák](../places/traditions.md#vintage-cars). Their colours are in the model (`Veterans.ts`), so the material stays white, `coat` keeps the colour for players online, and they are neither
  dented nor repainted. The driver of the open one stays visible. Speeds are a **guess** for the type.
- **Bolt taxis:** two in the whole traffic, rare on purpose; white Octavias with green lettering of our own. With a goal set on the map, on foot, without stars and with the money, a taxi within 15 m stops for up to 14 s (`passenger`), and the door button takes
  the player there: the picture goes dark, minutes pass, and they stand at the edge of the street by the goal. Without a goal the taxi can be stolen like any car. Fares (`Taxi.ts`, €2 and €4 a km) are a **guess**. Which taxis really drive in Gajary is not known.

## The driver's seat

In the [first-person view](runtime.md#views) `Cockpit` adds a dashboard and a steering wheel to the vehicle, leaves out its tinted glass and gives the place of the eyes. Fire engine and bus have no modelled inside, so there the
eyes are at the very front; the tractor has a wheel of its own. All of it is invented.

## Parking

A place is used only if a vehicle fits: no wall, not on the carriageway, not in a room (`world.roomAt`), not in a garden closed by a
hedge, not in a service zone, not among the [ramps](skate-and-drone.md#on-wheels). `RACKS` lists where bicycles, scooters and mopeds lean; `SEEN` holds two cars seen in
[street pictures](../sources/street-view.md), a dark Golf on Na Riadku and a white Rifter on Hlavná; `SEEN_ON_DRIVES` three on the driveways of 1. mája. Police cars with flashing beacons stand at the [roadblocks](world-building.md#roadblocks). A blue tractor waits by the [fields](../places/home-market-fields.md#fields), a red one by the bunker. The rest is a **guess**.

Until 2026-12-29 the rest stood on the verge along the streets: 142 of 193 on grass, 37 touching a footpath, 5 in a wall; the user found them in parks, walls and on pavements. Now they stand in driveways, behind real gates of the
[plot fences](../data/plot-fences.md) that are left open (`Gate.host`), in the car parks of OSM, and on every third [parking space](../data/plot-fences.md) behind the block of flats. Five still touch the edge of a footpath with a corner. Which houses have a car is a **guess**.

Who sits in them, how they honk and get out, the models of the tractors and the place of the fire engine: [Drivers, tractors and fire engine](drivers.md).

A bin lorry (`garbage`) waits near the fire station, for the [dustman](jobs.md#dustman) or a thief.
The [ambulance](../places/village-days.md#ambulance) (`ambulance`, body `transporter`) exists only while it is called; its blue light flashes under way.

Lesson of 2026-12-25: three two-wheelers stood inside the stadium stand once it could be entered. After moving walls, run the
reachability check in [Testing](../guides/testing.md).
