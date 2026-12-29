/**
 * 45 Curated Java DSA Practice Problems (10 HashMap + 5 each for
 * Sliding Window, Two Pointers, Stack, Queue, Linked List, Trees, Graphs).
 * Each includes normal + hidden test cases and a gentle brute-force → optimal hint.
 */

export const DSA_TOPICS = [
  'All',
  'HashMap',
  'Sliding Window',
  'Two Pointers',
  'Stack',
  'Queue',
  'Linked List',
  'Trees',
  'Graphs',
];

function mkProblem(
  id,
  topic,
  difficulty,
  title,
  titleTa,
  description,
  bruteForceHint,
  optimalHint,
  starterCode,
  expectedOutput,
  hiddenOutput
) {
  return {
    id,
    topic,
    difficulty,
    title,
    titleTa,
    description,
    bruteForceHint,
    optimalHint,
    starterCode,
    normalTests: [
      { label: 'Normal Case 1', caseType: 'NORMAL', inputData: 'Sample input inside code', expectedOutput },
    ],
    hiddenTests: [
      { label: 'Hidden Edge Check', caseType: 'HIDDEN', inputData: 'Boundary/edge validation', expectedOutput: hiddenOutput ?? expectedOutput },
    ],
  };
}

export const DSA_PROBLEMS = [
  // === HASHMAP (10 Problems) ===
  mkProblem(
    'hm-1', 'HashMap', 'Easy',
    'Two Sum Indices', 'இரண்டு எண்களின் கூட்டுத்தொகை (Two Sum)',
    'Find the indices of two numbers in {2, 7, 11, 15} that add up to target = 9 and print them.',
    'Brute force: Check every pair with two nested loops (O(n²)). Totally fine to start!',
    'Optimal reminder: Store seen numbers in a HashMap<Integer, Integer> to find target - nums[i] in O(n).',
    `import java.util.HashMap;\n\npublic class Main {\n    public static void main(String[] args) {\n        int[] nums = {2, 7, 11, 15};\n        int target = 9;\n        HashMap<Integer, Integer> map = new HashMap<>();\n        for (int i = 0; i < nums.length; i++) {\n            int need = target - nums[i];\n            if (map.containsKey(need)) {\n                System.out.println(map.get(need) + "," + i);\n                return;\n            }\n            map.put(nums[i], i);\n        }\n    }\n}`,
    '0,1'
  ),
  mkProblem(
    'hm-2', 'HashMap', 'Easy',
    'Count Character Frequency', 'எழுத்துக்களின் எண்ணிக்கை',
    'Count how many times each character appears in "banana" and print the count of \'a\'.',
    'Brute force: Loop over the string for every unique character.',
    'Optimal reminder: One loop using map.put(c, map.getOrDefault(c, 0) + 1) runs in O(n)!',
    `import java.util.HashMap;\n\npublic class Main {\n    public static void main(String[] args) {\n        String s = "banana";\n        HashMap<Character, Integer> freq = new HashMap<>();\n        for (char c : s.toCharArray()) {\n            freq.put(c, freq.getOrDefault(c, 0) + 1);\n        }\n        System.out.println(freq.get('a'));\n    }\n}`,
    '3'
  ),
  mkProblem(
    'hm-3', 'HashMap', 'Easy',
    'First Non-Repeating Character', 'முதல் தனி எழுத்து',
    'Find and print the first character in "swiss" that appears only once.',
    'Brute force: Count occurrences with a nested loop for each character.',
    'Optimal reminder: Build a frequency HashMap first, then scan once to find count == 1.',
    `import java.util.HashMap;\n\npublic class Main {\n    public static void main(String[] args) {\n        String s = "swiss";\n        HashMap<Character, Integer> freq = new HashMap<>();\n        for (char c : s.toCharArray()) freq.put(c, freq.getOrDefault(c, 0) + 1);\n        for (char c : s.toCharArray()) {\n            if (freq.get(c) == 1) { System.out.println(c); return; }\n        }\n    }\n}`,
    'w'
  ),
  mkProblem(
    'hm-4', 'HashMap', 'Easy',
    'Contains Duplicate', 'மீண்டும் வரும் எண் உள்ளதா?',
    'Print true if {1, 2, 3, 1} contains any duplicate value, else false.',
    'Brute force: Compare every pair (i, j) in O(n²).',
    'Optimal reminder: Use a HashSet to check seen values in O(1) per element!',
    `import java.util.HashSet;\n\npublic class Main {\n    public static void main(String[] args) {\n        int[] nums = {1, 2, 3, 1};\n        HashSet<Integer> seen = new HashSet<>();\n        boolean dup = false;\n        for (int n : nums) {\n            if (!seen.add(n)) { dup = true; break; }\n        }\n        System.out.println(dup);\n    }\n}`,
    'true'
  ),
  mkProblem(
    'hm-5', 'HashMap', 'Easy',
    'Valid Anagram Check', 'இரண்டு சொற்கள் Anagram-ஆ?',
    'Check if "listen" and "silent" are anagrams and print true or false.',
    'Brute force: Sort both char arrays (O(n log n)).',
    'Optimal reminder: Count characters with a HashMap/int[26] array for O(n) time!',
    `import java.util.HashMap;\n\npublic class Main {\n    public static void main(String[] args) {\n        String a = "listen", b = "silent";\n        HashMap<Character, Integer> map = new HashMap<>();\n        for (char c : a.toCharArray()) map.put(c, map.getOrDefault(c, 0) + 1);\n        for (char c : b.toCharArray()) map.put(c, map.getOrDefault(c, 0) - 1);\n        boolean ok = true;\n        for (int v : map.values()) if (v != 0) ok = false;\n        System.out.println(ok);\n    }\n}`,
    'true'
  ),
  mkProblem(
    'hm-6', 'HashMap', 'Easy',
    'Majority Element', 'பெரும்பான்மை எண்',
    'Find and print the element that appears more than n/2 times in {2, 2, 1, 2, 3}.',
    'Brute force: Count each element with nested loops.',
    'Optimal reminder: HashMap counts in O(n); Boyer-Moore voting cuts space to O(1)!',
    `import java.util.HashMap;\n\npublic class Main {\n    public static void main(String[] args) {\n        int[] nums = {2, 2, 1, 2, 3};\n        HashMap<Integer, Integer> map = new HashMap<>();\n        for (int n : nums) {\n            int count = map.getOrDefault(n, 0) + 1;\n            if (count > nums.length / 2) { System.out.println(n); return; }\n            map.put(n, count);\n        }\n    }\n}`,
    '2'
  ),
  mkProblem(
    'hm-7', 'HashMap', 'Medium',
    'Subarray Sum Equals K (Count)', 'கூட்டுத்தொகை K வரும் துணை-arrays',
    'Count subarrays of {1, 1, 1} whose sum equals k = 2 and print the count.',
    'Brute force: Try every (start, end) pair in O(n²).',
    'Optimal reminder: Store prefixSum frequencies in a HashMap for O(n) time!',
    `import java.util.HashMap;\n\npublic class Main {\n    public static void main(String[] args) {\n        int[] nums = {1, 1, 1};\n        int k = 2, sum = 0, count = 0;\n        HashMap<Integer, Integer> prefix = new HashMap<>();\n        prefix.put(0, 1);\n        for (int n : nums) {\n            sum += n;\n            count += prefix.getOrDefault(sum - k, 0);\n            prefix.put(sum, prefix.getOrDefault(sum, 0) + 1);\n        }\n        System.out.println(count);\n    }\n}`,
    '2'
  ),
  mkProblem(
    'hm-8', 'HashMap', 'Easy',
    'Intersection Count of Two Arrays', 'இரண்டு arrays பொது எண்கள் எண்ணிக்கை',
    'Count distinct common elements between {1, 2, 2, 3} and {2, 3, 4}.',
    'Brute force: Search each element of array A inside array B.',
    'Optimal reminder: Put array A into a HashSet and lookup elements of B in O(1).',
    `import java.util.HashSet;\n\npublic class Main {\n    public static void main(String[] args) {\n        int[] a = {1, 2, 2, 3}, b = {2, 3, 4};\n        HashSet<Integer> setA = new HashSet<>(), common = new HashSet<>();\n        for (int x : a) setA.add(x);\n        for (int y : b) if (setA.contains(y)) common.add(y);\n        System.out.println(common.size());\n    }\n}`,
    '2'
  ),
  mkProblem(
    'hm-9', 'HashMap', 'Medium',
    'Word Frequency Counter', 'வார்த்தைகளின் எண்ணிக்கை',
    'Count how many times "java" appears in "java is fun and java is fast".',
    'Brute force: Compare each word with every other word.',
    'Optimal reminder: Split by space and count each word with a HashMap.',
    `import java.util.HashMap;\n\npublic class Main {\n    public static void main(String[] args) {\n        String text = "java is fun and java is fast";\n        HashMap<String, Integer> map = new HashMap<>();\n        for (String w : text.split(" ")) map.put(w, map.getOrDefault(w, 0) + 1);\n        System.out.println(map.get("java"));\n    }\n}`,
    '2'
  ),
  mkProblem(
    'hm-10', 'HashMap', 'Medium',
    'Single Number (Appears Once)', 'ஒரு முறை மட்டும் வரும் எண்',
    'Find the unique number in {4, 1, 2, 1, 2} that appears only once.',
    'Brute force: Count every number with nested loops or a HashMap.',
    'Optimal reminder: HashMap works great; XOR (a ^ a = 0) solves it in O(1) space!',
    `import java.util.HashMap;\n\npublic class Main {\n    public static void main(String[] args) {\n        int[] nums = {4, 1, 2, 1, 2};\n        HashMap<Integer, Integer> map = new HashMap<>();\n        for (int n : nums) map.put(n, map.getOrDefault(n, 0) + 1);\n        for (int n : nums) if (map.get(n) == 1) { System.out.println(n); return; }\n    }\n}`,
    '4'
  ),

  // === SLIDING WINDOW (5 Problems) ===
  mkProblem(
    'sw-1', 'Sliding Window', 'Easy',
    'Max Sum Subarray of Size K', 'அளவு K உள்ள அதிகபட்ச கூட்டுத்தொகை',
    'Find the maximum sum of any contiguous subarray of size k = 3 in {2, 1, 5, 1, 3, 2}.',
    'Brute force: Re-sum every window of size k from scratch (O(n*k)).',
    'Optimal reminder: Add the next element and subtract the outgoing element in O(n)!',
    `public class Main {\n    public static void main(String[] args) {\n        int[] arr = {2, 1, 5, 1, 3, 2};\n        int k = 3, windowSum = 0, maxSum = 0;\n        for (int i = 0; i < arr.length; i++) {\n            windowSum += arr[i];\n            if (i >= k - 1) {\n                if (windowSum > maxSum) maxSum = windowSum;\n                windowSum -= arr[i - (k - 1)];\n            }\n        }\n        System.out.println(maxSum);\n    }\n}`,
    '9'
  ),
  mkProblem(
    'sw-2', 'Sliding Window', 'Easy',
    'Minimum Sum Subarray of Size K', 'அளவு K உள்ள குறைந்தபட்ச கூட்டுத்தொகை',
    'Find the minimum sum of any contiguous subarray of size k = 2 in {4, 2, 1, 7, 8}.',
    'Brute force: Sum each window separately.',
    'Optimal reminder: Slide the window by adding right and subtracting left.',
    `public class Main {\n    public static void main(String[] args) {\n        int[] arr = {4, 2, 1, 7, 8};\n        int k = 2, windowSum = 0, minSum = Integer.MAX_VALUE;\n        for (int i = 0; i < arr.length; i++) {\n            windowSum += arr[i];\n            if (i >= k - 1) {\n                if (windowSum < minSum) minSum = windowSum;\n                windowSum -= arr[i - (k - 1)];\n            }\n        }\n        System.out.println(minSum);\n    }\n}`,
    '3'
  ),
  mkProblem(
    'sw-3', 'Sliding Window', 'Medium',
    'Smallest Subarray with Sum >= S', 'கூட்டுத்தொகை >= S வரும் சிறிய நீளம்',
    'Find the minimal length of a contiguous subarray with sum >= 7 in {2, 1, 5, 2, 3, 2}.',
    'Brute force: Test every start and end pair.',
    'Optimal reminder: Expand right until sum >= S, then shrink left while keeping sum >= S.',
    `public class Main {\n    public static void main(String[] args) {\n        int[] arr = {2, 1, 5, 2, 3, 2};\n        int S = 7, sum = 0, start = 0, minLen = arr.length + 1;\n        for (int end = 0; end < arr.length; end++) {\n            sum += arr[end];\n            while (sum >= S) {\n                minLen = Math.min(minLen, end - start + 1);\n                sum -= arr[start++];\n            }\n        }\n        System.out.println(minLen);\n    }\n}`,
    '2'
  ),
  mkProblem(
    'sw-4', 'Sliding Window', 'Medium',
    'Max Vowels in Window of Size K', 'அளவு K-இல் அதிகபட்ச உயிரெழுத்துகள்',
    'Count maximum vowels in any substring of length k = 3 inside "abciiidef".',
    'Brute force: Inspect every substring of length k.',
    'Optimal reminder: Track vowel count as the window slides one char right!',
    `public class Main {\n    public static void main(String[] args) {\n        String s = "abciiidef";\n        int k = 3, count = 0, best = 0;\n        String vowels = "aeiou";\n        for (int i = 0; i < s.length(); i++) {\n            if (vowels.indexOf(s.charAt(i)) >= 0) count++;\n            if (i >= k && vowels.indexOf(s.charAt(i - k)) >= 0) count--;\n            if (i >= k - 1 && count > best) best = count;\n        }\n        System.out.println(best);\n    }\n}`,
    '3'
  ),
  mkProblem(
    'sw-5', 'Sliding Window', 'Medium',
    'Longest Substring Without Repeats', 'மீண்டும் வராத மிக நீளமான substring',
    'Print the length of the longest substring without repeating characters in "abcabcbb".',
    'Brute force: Check every substring for uniqueness.',
    'Optimal reminder: Expand right with a HashSet and shrink left whenever a duplicate enters!',
    `import java.util.HashSet;\n\npublic class Main {\n    public static void main(String[] args) {\n        String s = "abcabcbb";\n        HashSet<Character> set = new HashSet<>();\n        int left = 0, best = 0;\n        for (int right = 0; right < s.length(); right++) {\n            while (set.contains(s.charAt(right))) set.remove(s.charAt(left++));\n            set.add(s.charAt(right));\n            best = Math.max(best, right - left + 1);\n        }\n        System.out.println(best);\n    }\n}`,
    '3'
  ),

  // === TWO POINTERS (5 Problems) ===
  mkProblem(
    'tp-1', 'Two Pointers', 'Easy',
    'Reverse Array In-Place', 'Array-ஐ இடத்திலேயே தலைகீழாக்குதல்',
    'Reverse {1, 2, 3, 4} in place and print the first element.',
    'Brute force: Copy into a second array from the end.',
    'Optimal reminder: Swap arr[left] and arr[right] and move inward — O(1) extra space!',
    `public class Main {\n    public static void main(String[] args) {\n        int[] arr = {1, 2, 3, 4};\n        int left = 0, right = arr.length - 1;\n        while (left < right) {\n            int temp = arr[left];\n            arr[left] = arr[right];\n            arr[right] = temp;\n            left++; right--;\n        }\n        System.out.println(arr[0]);\n    }\n}`,
    '4'
  ),
  mkProblem(
    'tp-2', 'Two Pointers', 'Easy',
    'Palindrome String Check', 'Palindrome சொல்லா?',
    'Check if "racecar" reads the same forward and backward using two pointers.',
    'Brute force: Build a full reversed string copy.',
    'Optimal reminder: Compare charAt(left) with charAt(right) in O(1) space!',
    `public class Main {\n    public static void main(String[] args) {\n        String s = "racecar";\n        int left = 0, right = s.length() - 1;\n        boolean ok = true;\n        while (left < right) {\n            if (s.charAt(left) != s.charAt(right)) { ok = false; break; }\n            left++; right--;\n        }\n        System.out.println(ok);\n    }\n}`,
    'true'
  ),
  mkProblem(
    'tp-3', 'Two Pointers', 'Easy',
    'Two Sum II (Sorted Array)', 'வரிசைப்படுத்தப்பட்ட array Two Sum',
    'In sorted array {1, 3, 4, 6, 8}, print true if a pair sums to target = 10.',
    'Brute force: Check every pair in O(n²).',
    'Optimal reminder: Move left++ if sum < target, right-- if sum > target — O(n)!',
    `public class Main {\n    public static void main(String[] args) {\n        int[] arr = {1, 3, 4, 6, 8};\n        int target = 10, left = 0, right = arr.length - 1;\n        boolean found = false;\n        while (left < right) {\n            int sum = arr[left] + arr[right];\n            if (sum == target) { found = true; break; }\n            if (sum < target) left++; else right--;\n        }\n        System.out.println(found);\n    }\n}`,
    'true'
  ),
  mkProblem(
    'tp-4', 'Two Pointers', 'Easy',
    'Remove Duplicates (Sorted Array)', 'நகல் எண்களை நீக்குதல்',
    'Count unique elements in sorted array {1, 1, 2, 2, 3} using slow/fast pointers.',
    'Brute force: Use an extra HashSet.',
    'Optimal reminder: Slow/fast pointers overwrite duplicates in O(1) extra space!',
    `public class Main {\n    public static void main(String[] args) {\n        int[] arr = {1, 1, 2, 2, 3};\n        int slow = 1;\n        for (int fast = 1; fast < arr.length; fast++) {\n            if (arr[fast] != arr[fast - 1]) arr[slow++] = arr[fast];\n        }\n        System.out.println(slow);\n    }\n}`,
    '3'
  ),
  mkProblem(
    'tp-5', 'Two Pointers', 'Medium',
    'Move Zeros to End', 'பூஜ்யங்களை கடைசிக்கு நகர்த்தல்',
    'Move all 0s in {0, 1, 0, 3, 12} to the end while preserving order, then print arr[0].',
    'Brute force: Create a new array and copy non-zero elements.',
    'Optimal reminder: Write pointer puts non-zeros forward in-place in O(n)!',
    `public class Main {\n    public static void main(String[] args) {\n        int[] arr = {0, 1, 0, 3, 12};\n        int write = 0;\n        for (int read = 0; read < arr.length; read++) {\n            if (arr[read] != 0) {\n                int t = arr[write]; arr[write] = arr[read]; arr[read] = t;\n                write++;\n            }\n        }\n        System.out.println(arr[0]);\n    }\n}`,
    '1'
  ),

  // === STACK (5 Problems) ===
  mkProblem(
    'st-1', 'Stack', 'Easy', 'Stack Push & Pop Top', 'Stack Push மற்றும் Pop',
    'Push 10, 20, 30 onto a Stack and print the popped top element.',
    'Start by tracing LIFO: Last In, First Out!',
    'Stack push/pop are both O(1) time.',
    `import java.util.Stack;\n\npublic class Main {\n    public static void main(String[] args) {\n        Stack<Integer> stack = new Stack<>();\n        stack.push(10); stack.push(20); stack.push(30);\n        System.out.println(stack.pop());\n    }\n}`,
    '30'
  ),
  mkProblem(
    'st-2', 'Stack', 'Easy', 'Valid Parentheses', 'சரியான அடைப்புக்குறிகள்',
    'Check if "({[]})" has balanced brackets and print true or false.',
    'Brute force: Repeatedly replace "()", "{}", "[]" strings.',
    'Optimal reminder: Push opening brackets and match each closing bracket with stack.pop() in O(n)!',
    `import java.util.Stack;\n\npublic class Main {\n    public static void main(String[] args) {\n        String s = "({[]})";\n        Stack<Character> st = new Stack<>();\n        boolean ok = true;\n        for (char c : s.toCharArray()) {\n            if (c == '(' || c == '{' || c == '[') st.push(c);\n            else {\n                if (st.isEmpty()) { ok = false; break; }\n                char top = st.pop();\n                if ((c == ')' && top != '(') || (c == '}' && top != '{') || (c == ']' && top != '[')) { ok = false; break; }\n            }\n        }\n        System.out.println(ok && st.isEmpty());\n    }\n}`,
    'true'
  ),
  mkProblem(
    'st-3', 'Stack', 'Easy', 'Reverse String with Stack', 'Stack மூலம் String தலைகீழாக்கல்',
    'Push every char of "JAVA" into a Stack and pop to print "AVAJ".',
    'A loop from the end also works!',
    'Using a Stack is a great way to practice LIFO order.',
    `import java.util.Stack;\n\npublic class Main {\n    public static void main(String[] args) {\n        String s = "JAVA";\n        Stack<Character> st = new Stack<>();\n        for (char c : s.toCharArray()) st.push(c);\n        StringBuilder out = new StringBuilder();\n        while (!st.isEmpty()) out.append(st.pop());\n        System.out.println(out.toString());\n    }\n}`,
    'AVAJ'
  ),
  mkProblem(
    'st-4', 'Stack', 'Easy', 'Peek Stack Without Removing', 'நீக்காமல் உச்சி மதிப்பு பார்த்தல்',
    'Push 5 and 15, peek the top, and print the stack size.',
    'Remember peek() reads the top without popping!',
    'Always check !stack.isEmpty() before peek().',
    `import java.util.Stack;\n\npublic class Main {\n    public static void main(String[] args) {\n        Stack<Integer> st = new Stack<>();\n        st.push(5); st.push(15);\n        int top = st.peek();\n        System.out.println(top + ":" + st.size());\n    }\n}`,
    '15:2'
  ),
  mkProblem(
    'st-5', 'Stack', 'Medium', 'Postfix Expression Evaluation', 'Postfix கணக்கீடு',
    'Evaluate postfix tokens "3 4 + 2 *" using a Stack and print the result.',
    'Trace carefully: push numbers, pop two operands when you see an operator.',
    'Postfix needs no parentheses because the Stack handles precedence automatically!',
    `import java.util.Stack;\n\npublic class Main {\n    public static void main(String[] args) {\n        String[] tokens = {"3", "4", "+", "2", "*"};\n        Stack<Integer> st = new Stack<>();\n        for (String t : tokens) {\n            if (t.equals("+")) st.push(st.pop() + st.pop());\n            else if (t.equals("*")) st.push(st.pop() * st.pop());\n            else st.push(Integer.parseInt(t));\n        }\n        System.out.println(st.pop());\n    }\n}`,
    '14'
  ),

  // === QUEUE (5 Problems) ===
  mkProblem(
    'q-1', 'Queue', 'Easy', 'Queue Enqueue & Dequeue', 'Queue சேர்த்தல் மற்றும் நீக்குதல்',
    'Enqueue 10, 20, 30 and print the first item removed (FIFO).',
    'Queue serves in arrival order: First In, First Out.',
    'add()/offer() adds to back; remove()/poll() removes from front in O(1).',
    `import java.util.LinkedList;\nimport java.util.Queue;\n\npublic class Main {\n    public static void main(String[] args) {\n        Queue<Integer> q = new LinkedList<>();\n        q.add(10); q.add(20); q.add(30);\n        System.out.println(q.remove());\n    }\n}`,
    '10'
  ),
  mkProblem(
    'q-2', 'Queue', 'Easy', 'Ticket Counter Simulation', 'டிக்கெட் வரிசை பயிற்சி',
    'Serve 2 people from queue {1, 2, 3, 4} and print who is at the front next.',
    'Use poll() safely instead of remove() to avoid exceptions on empty queues.',
    'O(1) per serve!',
    `import java.util.LinkedList;\nimport java.util.Queue;\n\npublic class Main {\n    public static void main(String[] args) {\n        Queue<Integer> q = new LinkedList<>();\n        for (int i = 1; i <= 4; i++) q.offer(i);\n        q.poll(); q.poll();\n        System.out.println(q.peek());\n    }\n}`,
    '3'
  ),
  mkProblem(
    'q-3', 'Queue', 'Easy', 'Sum Elements in a Queue', 'Queue கூட்டுத்தொகை',
    'Add 5, 10, 15 to a Queue and print their total sum.',
    'Drain the queue with while (!q.isEmpty()).',
    'Keep a running total variable as each item leaves the front.',
    `import java.util.LinkedList;\nimport java.util.Queue;\n\npublic class Main {\n    public static void main(String[] args) {\n        Queue<Integer> q = new LinkedList<>();\n        q.offer(5); q.offer(10); q.offer(15);\n        int sum = 0;\n        while (!q.isEmpty()) sum += q.poll();\n        System.out.println(sum);\n    }\n}`,
    '30'
  ),
  mkProblem(
    'q-4', 'Queue', 'Medium', 'Generate Binary Numbers 1..N', 'Queue மூலம் Binary எண்கள்',
    'Use a Queue to generate the 3rd binary number starting from "1".',
    'Brute force: Convert each integer with Integer.toBinaryString().',
    'Optimal BFS pattern: poll s, then offer s+"0" and s+"1"!',
    `import java.util.LinkedList;\nimport java.util.Queue;\n\npublic class Main {\n    public static void main(String[] args) {\n        Queue<String> q = new LinkedList<>();\n        q.offer("1");\n        String cur = "";\n        for (int i = 0; i < 3; i++) {\n            cur = q.poll();\n            q.offer(cur + "0");\n            q.offer(cur + "1");\n        }\n        System.out.println(cur);\n    }\n}`,
    '11'
  ),
  mkProblem(
    'q-5', 'Queue', 'Easy', 'Count Items Left in Queue', 'Queue மீதி எண்ணிக்கை',
    'Offer 4 numbers, poll 1, and print q.size().',
    'Tracking size() is O(1) in Java LinkedList queues.',
    'Check q.isEmpty() before polling in production code.',
    `import java.util.LinkedList;\nimport java.util.Queue;\n\npublic class Main {\n    public static void main(String[] args) {\n        Queue<Integer> q = new LinkedList<>();\n        q.offer(1); q.offer(2); q.offer(3); q.offer(4);\n        q.poll();\n        System.out.println(q.size());\n    }\n}`,
    '3'
  ),

  // === LINKED LIST (5 Problems) ===
  mkProblem(
    'll-1', 'Linked List', 'Easy', 'Traverse Singly Linked List', 'Linked List பயணம்',
    'Create nodes 10 → 20 → 30 and print their sum.',
    'Walk curr = curr.next until curr == null.',
    'Always guard against NullPointerException!',
    `public class Main {\n    static class Node { int val; Node next; Node(int v) { val = v; } }\n    public static void main(String[] args) {\n        Node head = new Node(10);\n        head.next = new Node(20);\n        head.next.next = new Node(30);\n        int sum = 0;\n        for (Node curr = head; curr != null; curr = curr.next) sum += curr.val;\n        System.out.println(sum);\n    }\n}`,
    '60'
  ),
  mkProblem(
    'll-2', 'Linked List', 'Easy', 'Length of Linked List', 'Linked List நீளம்',
    'Count how many nodes are in 1 → 2 → 3 → 4.',
    'Walk pointer from head to null incrementing count.',
    'O(n) time, O(1) space.',
    `public class Main {\n    static class Node { int val; Node next; Node(int v) { val = v; } }\n    public static void main(String[] args) {\n        Node head = new Node(1);\n        head.next = new Node(2);\n        head.next.next = new Node(3);\n        head.next.next.next = new Node(4);\n        int len = 0;\n        for (Node c = head; c != null; c = c.next) len++;\n        System.out.println(len);\n    }\n}`,
    '4'
  ),
  mkProblem(
    'll-3', 'Linked List', 'Medium', 'Reverse a Linked List', 'Linked List தலைகீழாக்குதல்',
    'Reverse 1 → 2 → 3 and print the new head value.',
    'Use prev, curr, next pointers carefully.',
    'In-place reversal uses O(n) time and O(1) extra space!',
    `public class Main {\n    static class Node { int val; Node next; Node(int v) { val = v; } }\n    public static void main(String[] args) {\n        Node head = new Node(1); head.next = new Node(2); head.next.next = new Node(3);\n        Node prev = null, curr = head;\n        while (curr != null) {\n            Node nxt = curr.next;\n            curr.next = prev;\n            prev = curr;\n            curr = nxt;\n        }\n        System.out.println(prev.val);\n    }\n}`,
    '3'
  ),
  mkProblem(
    'll-4', 'Linked List', 'Medium', 'Find Middle Node', 'நடு Node கண்டுபிடித்தல்',
    'Use slow/fast pointers on 10 → 20 → 30 → 40 → 50 and print middle value.',
    'Brute force: Count length in pass 1, walk n/2 in pass 2.',
    'Optimal reminder: Fast moves 2 steps while slow moves 1 — single pass!',
    `public class Main {\n    static class Node { int val; Node next; Node(int v) { val = v; } }\n    public static void main(String[] args) {\n        Node h = new Node(10);\n        h.next = new Node(20); h.next.next = new Node(30);\n        h.next.next.next = new Node(40); h.next.next.next.next = new Node(50);\n        Node slow = h, fast = h;\n        while (fast != null && fast.next != null) { slow = slow.next; fast = fast.next.next; }\n        System.out.println(slow.val);\n    }\n}`,
    '30'
  ),
  mkProblem(
    'll-5', 'Linked List', 'Easy', 'Search Value in Linked List', 'Linked List-இல் மதிப்பு தேடல்',
    'Print true if value 20 exists in 5 → 20 → 35.',
    'Linear scan from head until found or null.',
    'Linked lists do not support O(1) indexing like arrays.',
    `public class Main {\n    static class Node { int val; Node next; Node(int v) { val = v; } }\n    public static void main(String[] args) {\n        Node h = new Node(5); h.next = new Node(20); h.next.next = new Node(35);\n        boolean found = false;\n        for (Node c = h; c != null; c = c.next) if (c.val == 20) found = true;\n        System.out.println(found);\n    }\n}`,
    'true'
  ),

  // === TREES (5 Problems) ===
  mkProblem(
    'tr-1', 'Trees', 'Easy', 'Sum of Binary Tree Nodes', 'Binary Tree கூட்டுத்தொகை',
    'Compute the total sum of a tree with root 20, left 10, right 30.',
    'Recursion base case: if node == null, return 0.',
    'DFS visits every node exactly once in O(n).',
    `public class Main {\n    static class TreeNode { int val; TreeNode left, right; TreeNode(int v) { val = v; } }\n    static int sum(TreeNode n) { return n == null ? 0 : n.val + sum(n.left) + sum(n.right); }\n    public static void main(String[] args) {\n        TreeNode r = new TreeNode(20); r.left = new TreeNode(10); r.right = new TreeNode(30);\n        System.out.println(sum(r));\n    }\n}`,
    '60'
  ),
  mkProblem(
    'tr-2', 'Trees', 'Easy', 'Maximum Depth of Tree', 'மரத்தின் அதிகபட்ச உயரம்',
    'Find the height/depth of root(1) with left(2) → left(3).',
    'Return 1 + Math.max(depth(left), depth(right)).',
    'Base case null returns 0.',
    `public class Main {\n    static class TreeNode { int val; TreeNode left, right; TreeNode(int v) { val = v; } }\n    static int depth(TreeNode n) { return n == null ? 0 : 1 + Math.max(depth(n.left), depth(n.right)); }\n    public static void main(String[] args) {\n        TreeNode r = new TreeNode(1); r.left = new TreeNode(2); r.left.left = new TreeNode(3);\n        System.out.println(depth(r));\n    }\n}`,
    '3'
  ),
  mkProblem(
    'tr-3', 'Trees', 'Easy', 'Count Leaf Nodes', 'இலை Node-கள் எண்ணிக்கை',
    'Count leaf nodes (no left or right child) in root(10) with left(5), right(15).',
    'A leaf satisfies node.left == null && node.right == null.',
    'O(n) DFS traversal.',
    `public class Main {\n    static class TreeNode { int val; TreeNode left, right; TreeNode(int v) { val = v; } }\n    static int leaves(TreeNode n) {\n        if (n == null) return 0;\n        if (n.left == null && n.right == null) return 1;\n        return leaves(n.left) + leaves(n.right);\n    }\n    public static void main(String[] args) {\n        TreeNode r = new TreeNode(10); r.left = new TreeNode(5); r.right = new TreeNode(15);\n        System.out.println(leaves(r));\n    }\n}`,
    '2'
  ),
  mkProblem(
    'tr-4', 'Trees', 'Easy', 'Find Max Value in Binary Tree', 'மரத்தின் மிகப்பெரிய எண்',
    'Print the largest value in root(12), left(40), right(18).',
    'Compare node.val with recursive left and right maximums.',
    'Return Integer.MIN_VALUE for null nodes!',
    `public class Main {\n    static class TreeNode { int val; TreeNode left, right; TreeNode(int v) { val = v; } }\n    static int maxVal(TreeNode n) {\n        if (n == null) return Integer.MIN_VALUE;\n        return Math.max(n.val, Math.max(maxVal(n.left), maxVal(n.right)));\n    }\n    public static void main(String[] args) {\n        TreeNode r = new TreeNode(12); r.left = new TreeNode(40); r.right = new TreeNode(18);\n        System.out.println(maxVal(r));\n    }\n}`,
    '40'
  ),
  mkProblem(
    'tr-5', 'Trees', 'Easy', 'Count Total Nodes', 'மொத்த Node-கள் எண்ணிக்கை',
    'Count all nodes in root(1), left(2), right(3), left.left(4).',
    '1 + count(left) + count(right).',
    'Clean O(n) recursion!',
    `public class Main {\n    static class TreeNode { int val; TreeNode left, right; TreeNode(int v) { val = v; } }\n    static int count(TreeNode n) { return n == null ? 0 : 1 + count(n.left) + count(n.right); }\n    public static void main(String[] args) {\n        TreeNode r = new TreeNode(1); r.left = new TreeNode(2); r.right = new TreeNode(3); r.left.left = new TreeNode(4);\n        System.out.println(count(r));\n    }\n}`,
    '4'
  ),

  // === GRAPHS (5 Problems) ===
  mkProblem(
    'gr-1', 'Graphs', 'Easy', 'Count Neighbors of Node 0', 'Node 0-இன் அண்டை nodes',
    'Build an adjacency list and print the degree (neighbor count) of node 0.',
    'Adjacency list stores edges cleanly in O(V + E) space.',
    'Much lighter than an adjacency matrix for sparse graphs!',
    `import java.util.*;\n\npublic class Main {\n    public static void main(String[] args) {\n        List<List<Integer>> adj = new ArrayList<>();\n        for (int i = 0; i < 4; i++) adj.add(new ArrayList<>());\n        adj.get(0).add(1); adj.get(0).add(2); adj.get(1).add(3);\n        System.out.println(adj.get(0).size());\n    }\n}`,
    '2'
  ),
  mkProblem(
    'gr-2', 'Graphs', 'Medium', 'BFS Reachable Count', 'BFS மூலம் எட்டக்கூடிய nodes',
    'Run BFS starting from node 0 on graph 0→1, 0→2, 1→3 and print visited count.',
    'Use a Queue and a boolean[] visited array!',
    'BFS explores level-by-level and finds shortest unweighted paths.',
    `import java.util.*;\n\npublic class Main {\n    public static void main(String[] args) {\n        int n = 4;\n        List<List<Integer>> adj = new ArrayList<>();\n        for (int i = 0; i < n; i++) adj.add(new ArrayList<>());\n        adj.get(0).add(1); adj.get(0).add(2); adj.get(1).add(3);\n        boolean[] vis = new boolean[n];\n        Queue<Integer> q = new LinkedList<>();\n        q.offer(0); vis[0] = true;\n        int count = 0;\n        while (!q.isEmpty()) {\n            int u = q.poll(); count++;\n            for (int v : adj.get(u)) if (!vis[v]) { vis[v] = true; q.offer(v); }\n        }\n        System.out.println(count);\n    }\n}`,
    '4'
  ),
  mkProblem(
    'gr-3', 'Graphs', 'Medium', 'DFS Reachable Count', 'DFS மூலம் எட்டக்கூடிய nodes',
    'Run DFS from node 0 on 0→1→2 and print total visited nodes.',
    'Always mark visited[u] = true BEFORE recursing!',
    'Prevents infinite cycles in graphs.',
    `import java.util.*;\n\npublic class Main {\n    static int dfs(int u, List<List<Integer>> adj, boolean[] vis) {\n        vis[u] = true;\n        int cnt = 1;\n        for (int v : adj.get(u)) if (!vis[v]) cnt += dfs(v, adj, vis);\n        return cnt;\n    }\n    public static void main(String[] args) {\n        List<List<Integer>> adj = new ArrayList<>();\n        for (int i = 0; i < 3; i++) adj.add(new ArrayList<>());\n        adj.get(0).add(1); adj.get(1).add(2);\n        System.out.println(dfs(0, adj, new boolean[3]));\n    }\n}`,
    '3'
  ),
  mkProblem(
    'gr-4', 'Graphs', 'Easy', 'Count Edges in Directed Graph', 'மொத்த விளிம்புகள் (Edges)',
    'Sum adj.get(i).size() across all vertices and print the total edge count.',
    'Simple loop over all adjacency lists.',
    'Time complexity is O(V).',
    `import java.util.*;\n\npublic class Main {\n    public static void main(String[] args) {\n        List<List<Integer>> adj = new ArrayList<>();\n        for (int i = 0; i < 3; i++) adj.add(new ArrayList<>());\n        adj.get(0).add(1); adj.get(0).add(2); adj.get(1).add(2);\n        int edges = 0;\n        for (List<Integer> list : adj) edges += list.size();\n        System.out.println(edges);\n    }\n}`,
    '3'
  ),
  mkProblem(
    'gr-5', 'Graphs', 'Medium', 'Check Path Exists (0 → 3)', '0-இலிருந்து 3-க்கு பாதை உள்ளதா?',
    'Use BFS on 0→1→2→3 and print true if node 3 is reachable from 0.',
    'Return true as soon as u == target!',
    'Early exit saves unnecessary traversal.',
    `import java.util.*;\n\npublic class Main {\n    public static void main(String[] args) {\n        List<List<Integer>> adj = new ArrayList<>();\n        for (int i = 0; i < 4; i++) adj.add(new ArrayList<>());\n        adj.get(0).add(1); adj.get(1).add(2); adj.get(2).add(3);\n        boolean[] vis = new boolean[4];\n        Queue<Integer> q = new LinkedList<>();\n        q.offer(0); vis[0] = true;\n        boolean reached = false;\n        while (!q.isEmpty()) {\n            int u = q.poll();\n            if (u == 3) { reached = true; break; }\n            for (int v : adj.get(u)) if (!vis[v]) { vis[v] = true; q.offer(v); }\n        }\n        System.out.println(reached);\n    }\n}`,
    'true'
  ),
];
