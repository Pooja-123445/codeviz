# CodeViz Architecture Overview

## End-to-End Student Flow (Verified Workflow)

1. Student enters question **"Find the maximum number in an array."** and submits:
   ```java
   int[] arr = {3, 8, 2, 5};
   int max = 0;

   for (int i = 0; i < arr.length; i++) {
       if (arr[i] > max) {
           max = arr[i];
       }
   }
   System.out.println(max);
   ```
2. Frontend navigates to `/processing` and invokes the Execution Service (`POST :8002/execute`).
3. Execution Service parses the source, detects the `max = 0` negative-array heuristic warning, runs normal + edge test cases (`[3,8,2,5]` passes, `[-10,-3,-7]` fails!), and produces a deterministic JSON trace of every event (`ARRAY_INITIALIZED`, `VARIABLE_INITIALIZED`, `LOOP_ITERATION_START`, `CONDITION_EVALUATED`, `VARIABLE_UPDATED`, `OUTPUT_PRINTED`).
4. Frontend sends those verified trace steps to the AI Teacher Service (`POST :8001/explain`) to generate paired English (`en`) and conversational Tamil (`ta`) narration with teacher emotions.
5. Animated Classroom (`/classroom`) renders **Prof. Viz**, clickable source lines, moving array pointer `i`, live variable boxes, condition gates, and full playback controls.
6. Student clicks **Ask** on `max = arr[i];`, sends a doubt, and `POST :8001/doubt` answers using the exact current line, step number, and verified memory snapshot.
7. Switching **English ↔ தமிழ்** instantaneously updates every teacher explanation and UI label without resubmitting code.
