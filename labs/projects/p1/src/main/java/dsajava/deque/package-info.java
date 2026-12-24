/**
 * A circular deque (milestone after M11, lesson 11.1).
 *
 * <p>Build here: {@code CircularDeque<E>} with {@code addFirst}, {@code addLast},
 * {@code pollFirst}, {@code pollLast}, {@code peekFirst}, {@code peekLast} and {@code size}: a
 * ring buffer with a head index that wraps around, and doubles when full. Example invariant: the
 * elements are {@code buf[head], buf[(head + 1) % cap], ...}, {@code size} of them, in order.
 *
 * <p>Reference for the randomised test: {@code java.util.ArrayDeque}.
 */
package dsajava.deque;
