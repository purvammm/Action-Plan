/**
 * The queries of the route planner, one class each. {@link railsaathi.planner.query.DirectTrains}
 * is finished; build the others as their modules finish, each with its tests, its command in
 * {@code Main}, and a row in the README's decision table:
 *
 * <ul>
 * <li>after M12: the waitlist confirmation order of a train (a priority queue; the rules of RS10);
 * <li>after M13: a platform plan for a station's daily timetable (a sweep line and a heap of free
 *     platforms; a train can hold its platform across midnight);
 * <li>after M16: station-name autocomplete (a trie; start from your RS14);
 * <li>after M19: connectivity after closing tracks or part of a line (union-find or BFS; RS17);
 * <li>after M20: the fastest route (Dijkstra on arrival time; RS21), the cheapest route
 *     (Dijkstra over states that know the train you are on, because each boarding pays a base
 *     fare; RS18), and routes with at most k changes (BFS over states or Bellman-Ford rounds; RS19).
 * </ul>
 */
package railsaathi.planner.query;
