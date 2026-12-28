export const SAMPLE_QUESTIONS = [
  {
    id: 'find-max-array',
    topic: 'Arrays',
    difficulty: 'Beginner',
    title: 'Find the maximum number in an array',
    titleTa: 'ஒரு array-இல் உள்ள மிகப்பெரிய எண்ணை கண்டுபிடிக்கவும்',
    description:
      'Given an integer array arr, find and print the largest number. Watch what happens with negative numbers when max starts at 0!',
    descriptionTa:
      'கொடுக்கப்பட்ட integer array-இல் மிகப்பெரிய எண்ணை கண்டுபிடித்து அச்சிடவும். max = 0 என்று வைத்தால் negative எண்களுக்கு என்ன ஆகும் என்று கவனிக்கவும்!',
    code: `public class Main {
    public static void main(String[] args) {
        int[] arr = {3, 8, 2, 5};
        int max = 0;

        for (int i = 0; i < arr.length; i++) {
            if (arr[i] > max) {
                max = arr[i];
            }
        }
        System.out.println(max);
    }
}`,
  },
  {
    id: 'linear-search',
    topic: 'Searching',
    difficulty: 'Beginner',
    title: 'Linear search in an array',
    titleTa: 'Array-இல் Linear Search மூலம் எண்ணை தேடவும்',
    description: 'Scan through an array one box at a time to locate the target number and print its index.',
    descriptionTa: 'ஒவ்வொரு பெட்டியாகப் பார்த்து target எண்ணின் index-ஐ கண்டுபிடித்து அச்சிடவும்.',
    code: `public class Main {
    public static void main(String[] args) {
        int[] arr = {4, 7, 1, 9, 3};
        int target = 9;
        int foundIndex = -1;

        for (int i = 0; i < arr.length; i++) {
            if (arr[i] == target) {
                foundIndex = i;
                break;
            }
        }
        System.out.println(foundIndex);
    }
}`,
  },
  {
    id: 'bubble-sort',
    topic: 'Sorting',
    difficulty: 'Intermediate',
    title: 'Sort an array using Bubble Sort',
    titleTa: 'Bubble Sort மூலம் array-ஐ வரிசைப்படுத்தவும்',
    description: 'Compare adjacent pairs and swap them so the largest numbers bubble up to the right.',
    descriptionTa: 'அருகருகே உள்ள எண்களை ஒப்பிட்டு மாற்றி ஏறுவரிசையில் வரிசைப்படுத்தவும்.',
    code: `public class Main {
    public static void main(String[] args) {
        int[] arr = {5, 1, 4, 2};
        for (int i = 0; i < arr.length - 1; i++) {
            for (int j = 0; j < arr.length - 1 - i; j++) {
                if (arr[j] > arr[j + 1]) {
                    int temp = arr[j];
                    arr[j] = arr[j + 1];
                    arr[j + 1] = temp;
                }
            }
        }
        System.out.println(arr[0]);
    }
}`,
  },
  {
    id: 'reverse-string',
    topic: 'Strings',
    difficulty: 'Beginner',
    title: 'Reverse a string',
    titleTa: 'ஒரு string-ஐ தலைகீழாக மாற்றவும்',
    description: 'Walk backward through each character in a string and build the reversed word.',
    descriptionTa: 'வார்த்தையின் கடைசி எழுத்திலிருந்து முதல் எழுத்து வரை நடந்து தலைகீழ் வார்த்தையை உருவாக்கவும்.',
    code: `public class Main {
    public static void main(String[] args) {
        String text = "CODE";
        String reversed = "";
        for (int i = text.length() - 1; i >= 0; i--) {
            reversed = reversed + text.charAt(i);
        }
        System.out.println(reversed);
    }
}`,
  },
  {
    id: 'stack-basics',
    topic: 'Stack',
    difficulty: 'Beginner',
    title: 'Stack push and pop (LIFO)',
    titleTa: 'Stack push மற்றும் pop (LIFO)',
    description: 'Push three numbers onto a Stack and pop the top plate off!',
    descriptionTa: 'மூன்று எண்களை Stack-இல் push செய்து, மேலே உள்ள எண்ணை pop செய்யவும்!',
    code: `import java.util.Stack;

public class Main {
    public static void main(String[] args) {
        Stack<Integer> stack = new Stack<>();
        stack.push(10);
        stack.push(20);
        stack.push(30);
        int popped = stack.pop();
        System.out.println(popped);
    }
}`,
  },
  {
    id: 'queue-basics',
    topic: 'Queue',
    difficulty: 'Beginner',
    title: 'Queue enqueue and dequeue (FIFO)',
    titleTa: 'Queue enqueue மற்றும் dequeue (FIFO)',
    description: 'Add numbers to the back of a waiting line and serve the first one from the front.',
    descriptionTa: 'வரிசையின் பின்னால் எண்களைச் சேர்த்து, முன்பக்கத்தில் உள்ள முதல் எண்ணை வெளியே எடுக்கவும்.',
    code: `import java.util.LinkedList;
import java.util.Queue;

public class Main {
    public static void main(String[] args) {
        Queue<Integer> queue = new LinkedList<>();
        queue.add(10);
        queue.add(20);
        queue.add(30);
        int served = queue.remove();
        System.out.println(served);
    }
}`,
  },
  {
    id: 'out-of-bounds-bug',
    topic: 'Conditions',
    difficulty: 'Beginner',
    title: 'Debug an off-by-one loop bug',
    titleTa: 'Off-by-one loop பிழையை கண்டுபிடிக்கவும்',
    description: 'This loop intentionally uses <= arr.length so you can watch the exact runtime crash!',
    descriptionTa: 'இந்த loop-இல் <= arr.length தவறாக உள்ளது — runtime error எப்படி வருகிறது என்று பாருங்கள்!',
    code: `public class Main {
    public static void main(String[] args) {
        int[] arr = {10, 20, 30};
        for (int i = 0; i <= arr.length; i++) {
            System.out.println(arr[i]);
        }
    }
}`,
  },
];
