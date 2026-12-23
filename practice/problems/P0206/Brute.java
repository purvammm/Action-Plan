class Brute {
    // Read the values from the front and push each one onto the front of a brand-new list.
    // O(n) time, O(n) extra space for the new nodes.
    public ListNode reverseList(ListNode head) {
        ListNode result = null;
        for (ListNode node = head; node != null; node = node.next) result = new ListNode(node.val, result);
        return result;
    }
}
