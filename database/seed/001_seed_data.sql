-- ==============================================================================
-- CodeViz Seed Data: Sample Questions & Test Cases
-- Covers Arrays, Strings, Loops, Conditions, Methods, Searching, Sorting,
-- Stack, Queue, Linked Lists, and Trees.
-- ==============================================================================

USE codeviz;

INSERT INTO questions (slug, title, title_ta, description, description_ta, topic, difficulty, starter_code, is_sample)
VALUES
(
  'find-max-array',
  'Find the maximum number in an array',
  'ஒரு array-இல் உள்ள மிகப்பெரிய எண்ணை கண்டுபிடிக்கவும்',
  'Given an integer array arr, find and display the maximum element in the array. Think about edge cases such as all negative numbers!',
  'ஒரு integer array (arr) கொடுக்கப்பட்டுள்ளது. அதில் உள்ள மிகப்பெரிய (maximum) எண்ணை கண்டுபிடித்து காட்டவும். எல்லா எண்களும் negative-ஆக இருந்தால் என்ன ஆகும் என்று யோசிக்கவும்!',
  'Arrays',
  'BEGINNER',
  'public class Main {\n    public static void main(String[] args) {\n        int[] arr = {3, 8, 2, 5};\n        int max = 0;\n\n        for (int i = 0; i < arr.length; i++) {\n            if (arr[i] > max) {\n                max = arr[i];\n            }\n        }\n        System.out.println(max);\n    }\n}',
  1
),
(
  'linear-search',
  'Linear search in an array',
  'Array-இல் Linear Search மூலம் எண்ணை தேடவும்',
  'Search for a target integer inside an array and print its index (or -1 if not found).',
  'கொடுக்கப்பட்ட array-இல் target எண்ணை தேடி, அதன் index-ஐ காட்டவும். கிடைக்கவில்லை என்றால் -1 காட்டவும்.',
  'Searching',
  'BEGINNER',
  'public class Main {\n    public static void main(String[] args) {\n        int[] arr = {4, 7, 1, 9, 3};\n        int target = 9;\n        int foundIndex = -1;\n\n        for (int i = 0; i < arr.length; i++) {\n            if (arr[i] == target) {\n                foundIndex = i;\n                break;\n            }\n        }\n        System.out.println(foundIndex);\n    }\n}',
  1
),
(
  'bubble-sort',
  'Sort an array using Bubble Sort',
  'Bubble Sort மூலம் array-ஐ வரிசைப்படுத்தவும்',
  'Sort an integer array in ascending order by repeatedly swapping adjacent elements that are out of order.',
  'அருகருகே உள்ள எண்களை ஒப்பிட்டு மாற்றுவதன் மூலம் array-ஐ ஏறுவரிசையில் (ascending order) வரிசைப்படுத்தவும்.',
  'Sorting',
  'INTERMEDIATE',
  'public class Main {\n    public static void main(String[] args) {\n        int[] arr = {5, 1, 4, 2};\n        for (int i = 0; i < arr.length - 1; i++) {\n            for (int j = 0; j < arr.length - 1 - i; j++) {\n                if (arr[j] > arr[j + 1]) {\n                    int temp = arr[j];\n                    arr[j] = arr[j + 1];\n                    arr[j + 1] = temp;\n                }\n            }\n        }\n        for (int n : arr) {\n            System.out.print(n + " ");\n        }\n    }\n}',
  1
),
(
  'reverse-string',
  'Reverse a string',
  'ஒரு string-ஐ தலைகீழாக மாற்றவும்',
  'Given a word, build and print its reversed string using a loop.',
  'ஒரு வார்த்தையை loop பயன்படுத்தி தலைகீழாக மாற்றி காட்டவும்.',
  'Strings',
  'BEGINNER',
  'public class Main {\n    public static void main(String[] args) {\n        String text = "CODE";\n        String reversed = "";\n        for (int i = text.length() - 1; i >= 0; i--) {\n            reversed = reversed + text.charAt(i);\n        }\n        System.out.println(reversed);\n    }\n}',
  1
),
(
  'stack-basics',
  'Stack push and pop operations',
  'Stack push மற்றும் pop செயல்பாடுகள்',
  'Push three numbers onto a stack (LIFO) and pop the top element.',
  'மூன்று எண்களை Stack-இல் (LIFO) push செய்து, மேலே உள்ள எண்ணை pop செய்யவும்.',
  'Stack',
  'BEGINNER',
  'import java.util.Stack;\n\npublic class Main {\n    public static void main(String[] args) {\n        Stack<Integer> stack = new Stack<>();\n        stack.push(10);\n        stack.push(20);\n        stack.push(30);\n        int popped = stack.pop();\n        System.out.println(popped);\n    }\n}',
  1
),
(
  'queue-basics',
  'Queue enqueue and dequeue',
  'Queue enqueue மற்றும் dequeue செயல்பாடுகள்',
  'Add items to a FIFO queue and remove the front item.',
  'ஒரு FIFO queue-இல் எண்களை சேர்த்து, முதலில் உள்ள எண்ணை வெளியே எடுக்கவும்.',
  'Queue',
  'BEGINNER',
  'import java.util.LinkedList;\nimport java.util.Queue;\n\npublic class Main {\n    public static void main(String[] args) {\n        Queue<Integer> queue = new LinkedList<>();\n        queue.add(10);\n        queue.add(20);\n        queue.add(30);\n        int removed = queue.remove();\n        System.out.println(removed);\n    }\n}',
  1
),
(
  'linked-list-traversal',
  'Traverse a singly linked list',
  'Singly Linked List-ஐ கடந்து செல்லுதல்',
  'Create a chain of three nodes and walk through them using the next pointer.',
  'மூன்று node-களை இணைத்து next pointer வழியாக ஒவ்வொரு மதிப்பையும் அச்சிடவும்.',
  'Linked Lists',
  'INTERMEDIATE',
  'public class Main {\n    static class Node {\n        int value;\n        Node next;\n        Node(int v) { this.value = v; }\n    }\n    public static void main(String[] args) {\n        Node head = new Node(10);\n        head.next = new Node(20);\n        head.next.next = new Node(30);\n        Node curr = head;\n        while (curr != null) {\n            System.out.print(curr.value + " ");\n            curr = curr.next;\n        }\n    }\n}',
  1
),
(
  'binary-tree-traversal',
  'Inorder traversal of a binary tree',
  'Binary Tree Inorder traversal',
  'Build a small binary tree and visit Left -> Root -> Right recursively.',
  'ஒரு சிறிய binary tree உருவாக்கி Left -> Root -> Right வரிசையில் செல்லவும்.',
  'Trees',
  'INTERMEDIATE',
  'public class Main {\n    static class TreeNode {\n        int val;\n        TreeNode left, right;\n        TreeNode(int v) { this.val = v; }\n    }\n    static void inorder(TreeNode node) {\n        if (node == null) return;\n        inorder(node.left);\n        System.out.print(node.val + " ");\n        inorder(node.right);\n    }\n    public static void main(String[] args) {\n        TreeNode root = new TreeNode(20);\n        root.left = new TreeNode(10);\n        root.right = new TreeNode(30);\n        inorder(root);\n    }\n}',
  1
)
ON DUPLICATE KEY UPDATE title = VALUES(title);

INSERT INTO test_cases (question_id, label, case_type, input_data, expected_output, is_hidden)
SELECT q.id, tc.label, tc.case_type, tc.input_data, tc.expected_output, tc.is_hidden
FROM questions q
JOIN (
  SELECT 'find-max-array' AS slug, 'Normal positive array' AS label, 'NORMAL' AS case_type, '[3, 8, 2, 5]' AS input_data, '8' AS expected_output, 0 AS is_hidden
  UNION ALL SELECT 'find-max-array', 'All negative numbers', 'EDGE', '[-10, -3, -7]', '-3', 0
  UNION ALL SELECT 'find-max-array', 'Single element', 'BOUNDARY', '[42]', '42', 0
  UNION ALL SELECT 'find-max-array', 'Duplicate maximums', 'DUPLICATE', '[5, 9, 9, 2]', '9', 0
  UNION ALL SELECT 'linear-search', 'Target present', 'NORMAL', 'arr=[4,7,1,9,3], target=9', '3', 0
  UNION ALL SELECT 'linear-search', 'Target missing', 'EDGE', 'arr=[4,7,1,9,3], target=99', '-1', 0
) tc ON q.slug = tc.slug;
