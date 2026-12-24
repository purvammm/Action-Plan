class Gen {
    // 1000 accounts of 9 emails each. 300 people, each with a pool of 20 emails; an account takes
    // 9 emails from its owner's pool, so accounts of one person often (not always) link up.
    // Names repeat across people, as the contract allows.
    static Object[] perfInput0(Random rnd) {
        String[] names = {"Asha", "Ravi", "Meera", "Dev", "Kiran", "Neha"};
        List<List<String>> accounts = new ArrayList<>();
        for (int i = 0; i < 1000; i++) {
            int p = rnd.nextInt(300);
            List<String> acc = new ArrayList<>();
            acc.add(names[p % names.length]);
            for (int j = 0; j < 9; j++) acc.add("p" + p + ".e" + rnd.nextInt(20) + "@rs.in");
            accounts.add(acc);
        }
        return new Object[]{accounts};
    }

    // Account i shares link{i+1} with account i + 1, so all 1000 accounts are one person:
    // 1001 link emails plus 7 own emails per account, 8001 in total.
    static Object[] perfInput1(Random rnd) {
        List<List<String>> accounts = new ArrayList<>();
        for (int i = 0; i < 1000; i++) {
            List<String> acc = new ArrayList<>();
            acc.add("Lata");
            acc.add("link" + i + "@rs.in");
            for (int j = 0; j < 7; j++) acc.add("own" + i + "." + j + "@rs.in");
            acc.add("link" + (i + 1) + "@rs.in");
            accounts.add(acc);
        }
        Collections.shuffle(accounts, rnd);
        return new Object[]{accounts};
    }

    // 1000 accounts with 9 emails each and no email in common: 1000 people in the answer.
    static Object[] perfInput2(Random rnd) {
        List<List<String>> accounts = new ArrayList<>();
        for (int i = 0; i < 1000; i++) {
            List<String> acc = new ArrayList<>();
            acc.add(i % 2 == 0 ? "Om" : "Zoya");
            for (int j = 8; j >= 0; j--) acc.add("u" + i + "." + j + "@mail.in");
            accounts.add(acc);
        }
        return new Object[]{accounts};
    }

    // Small inputs for the stress test: up to 7 accounts of up to 3 emails, drawn from small
    // per-person pools so that links, repeats and identical names all occur.
    static Object[] stressInput(Random rnd, int t) {
        String[] names = {"Asha", "Ravi", "Asha", "Dev"};
        int people = 1 + rnd.nextInt(4);
        int n = 1 + rnd.nextInt(Math.min(7, 1 + t / 30));
        List<List<String>> accounts = new ArrayList<>();
        for (int i = 0; i < n; i++) {
            int p = rnd.nextInt(people);
            List<String> acc = new ArrayList<>();
            acc.add(names[p]);
            int k = 1 + rnd.nextInt(3);
            for (int j = 0; j < k; j++) acc.add("p" + p + "e" + rnd.nextInt(4) + "@rs.in");
            accounts.add(acc);
        }
        return new Object[]{accounts};
    }
}
