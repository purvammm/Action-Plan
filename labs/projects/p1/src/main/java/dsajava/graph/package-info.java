/**
 * Graph algorithms on an adjacency list (milestones after M18, lessons 18.2 and 18.3, and after
 * M20, lessons 20.1, 20.3, 20.4 and 20.5).
 *
 * <p>Build here: a small {@code Graph} (vertices 0 to n - 1, directed or undirected, optional
 * weights), then breadth-first and depth-first search (iterative, so that deep graphs do not
 * overflow the stack), topological sort that reports a cycle, Dijkstra with a
 * {@code PriorityQueue} and stale entries skipped, 0-1 BFS with an {@code ArrayDeque}, and
 * Kruskal with your {@code UnionFind}.
 *
 * <p>References for the randomised tests, on small random graphs: Floyd-Warshall or
 * Bellman-Ford for distances, every edge going forward in the order for topological sort (and a
 * cycle reported exactly when a brute-force search finds one), and the weight of a brute-force
 * minimum spanning tree over all edge subsets for Kruskal on graphs of up to 10 edges.
 */
package dsajava.graph;
