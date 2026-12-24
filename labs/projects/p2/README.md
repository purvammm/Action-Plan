# Rail Saathi route planner

A command-line route planner for Rail Saathi, a fictional Indian railway network of [N]
stations and [N] trains. It answers [N] kinds of question with the algorithm that fits each
one; every answer is backed by tests and measured on the full network. The network and all
its names are invented.

## Build and run

You need JDK 21 or newer and Maven 3.9.

```
mvn -q package                                         # compile, test, build the jar
java -jar target/rail-saathi-planner.jar generate      # write the dataset to data/
java -jar target/rail-saathi-planner.jar info          # its size and station codes to try
java -jar target/rail-saathi-planner.jar direct FROM TO
java -jar target/rail-saathi-planner.jar time          # time the direct query
java -jar target/rail-saathi-planner.jar help          # every command
```

## The dataset

`generate` writes six CSV files to `data/` from a seed (2027 unless you pass `--seed`): 3,000
stations and 2,000 trains unless you pass `--stations` and `--trains`. The same seed and sizes
give the same files on every machine, because the algorithm of `java.util.Random` is part of
its specification; `generate` and `info` print a fingerprint to compare.

| File | One row per | Columns |
|---|---|---|
| `stations.csv` | station | code, name, x_km, y_km, platforms, junction |
| `tracks.csv` | track segment between neighbouring stations | from, to, km, line |
| `trains.csv` | train | number, name, type, base_fare_paise, paise_per_km |
| `stops.csv` | stop of a train, in running order | train, seq, station, arrive, depart, km |
| `waitlist.csv` | passenger waiting for a seat | pnr, train, age, booked_at |
| `cancellations.csv` | cancellation that frees seats | train, at, seats |

The rules:

- Every train runs every day. Times are minutes after midnight of the day the train leaves
  its origin, so 1510 is 01:10 the next day.
- A train holds its platform from `arrive` up to, but not including, `depart`: at its origin
  from 15 minutes before it leaves, at its terminus for 10 minutes after it arrives.
- A ticket for one train costs `base_fare_paise + paise_per_km × km` (100 paise = ₹1); a
  journey with a change pays for each train it boards.
- A line is the chain of track segments between two junctions. A segment's `km` is never less
  than the straight-line distance between its stations, worked out from `x_km` and `y_km`.
- Seats freed by a cancellation go to that train's waitlist one at a time: senior citizens
  (aged 60 or over) first, then the earliest booking, then the smaller PNR. A passenger who
  books in minute t can get a seat freed in minute t. A seat that nobody is waiting for goes
  back on general sale. Neither file is sorted by time.
- Changing trains: [your rule, for example: the next train must leave at or after the minute
  the first one arrives, so a zero-minute change is allowed].

## Queries and the algorithms behind them

| Question | Command | Algorithm | Cost | Why this one |
|---|---|---|---|---|
| Which trains go from A to B without a change? | `direct A B` | an index of the trains calling at each station; intersect A's and B's lists | O(a + b + k log k) per query for a and b calls and k answers, O(S) once for S stops | [why] |
| In what order does a train's waitlist get seats? | `waitlist TRAIN` | [algorithm] | [cost] | [why] |
| How many platforms does a station's timetable need? | `platforms STATION` | [algorithm] | [cost] | [why] |
| Which stations start with these letters? | `complete PREFIX` | [algorithm] | [cost] | [why] |
| What stays connected if a track closes? | `closure A B` | [algorithm] | [cost] | [why] |
| What is the fastest route? | `route A B --by time` | [algorithm] | [cost] | [why] |
| What is the cheapest route? | `route A B --by fare` | [algorithm] | [cost] | [why] |
| What is the best route with at most k changes? | `route A B --max-changes K` | [algorithm] | [cost] | [why] |

## Architecture

```
railsaathi.planner          Main: the command line; Format: times, durations, fares
railsaathi.planner.model    Network and its records: Station, Track, Train, Stop, WaitlistEntry, Cancellation
railsaathi.planner.data     Generator: the seeded dataset; NetworkFiles: the CSV files in and out
railsaathi.planner.query    DirectTrains, [your queries]
```

[Your sketch: what loads the data, which index each query builds, and what they share.]

## Tests

[N] tests, run by `mvn test`. Each query is tested on a small hand-made network with its edge
cases ([unknown and unreachable stations, ties, a journey past midnight, a zero-minute
change]) and against a brute force on generated networks.

## Benchmarks

Machine: [processor, memory, operating system, JDK]. Dataset: seed 2027, 3,000 stations,
2,000 trains. Times are per query, after the dataset is loaded.

| Query | Queries | Median | 95th percentile | Slowest |
|---|---|---|---|---|
| direct | 1,000 | [ms] | [ms] | [ms] |
| [query] | [n] | [ms] | [ms] | [ms] |

## Demo

[A link to a short recording of `generate`, `info` and your queries.]

## Credits

The dataset generator, the CSV loader, the command line and the direct-trains query came from
the starter project of the course "DSA Mastery in Java". [What you changed in them; everything
else is your own work.]
