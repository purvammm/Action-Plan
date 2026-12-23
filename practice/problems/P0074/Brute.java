class Brute {
    // Look at every cell: O(rows * cols).
    public boolean searchMatrix(int[][] matrix, int target) {
        for (int[] row : matrix)
            for (int value : row)
                if (value == target) return true;
        return false;
    }
}
