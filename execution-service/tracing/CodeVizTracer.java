package codeviz;

import java.util.*;

/**
 * Deterministic runtime trace recorder used when compiling and running
 * instrumented Java submissions inside the isolated Docker worker.
 *
 * Emits newline-delimited JSON events prefixed with "__CODEVIZ_TRACE__:"
 * so the execution service separates trace events from student stdout.
 */
public final class CodeVizTracer {
    private static int stepCounter = 0;
    private static final int MAX_STEPS = 250;
    private static final String PREFIX = "__CODEVIZ_TRACE__:";

    private CodeVizTracer() {}

    public static void emit(
            int line,
            String eventType,
            String expression,
            String evaluatedResult,
            String pointerName,
            Integer pointerIndex,
            String targetName,
            Map<String, Object> variables
    ) {
        if (stepCounter >= MAX_STEPS) {
            throw new RuntimeException("Trace step limit exceeded (" + MAX_STEPS + "). Possible infinite loop.");
        }
        stepCounter++;
        StringBuilder sb = new StringBuilder(PREFIX);
        sb.append("{");
        sb.append("\"step\":").append(stepCounter).append(",");
        sb.append("\"line\":").append(line).append(",");
        sb.append("\"event\":").append(jsonStr(eventType)).append(",");
        sb.append("\"expression\":").append(jsonStr(expression)).append(",");
        sb.append("\"evaluated_result\":").append(jsonStr(evaluatedResult)).append(",");
        sb.append("\"pointer_name\":").append(pointerName == null ? "null" : jsonStr(pointerName)).append(",");
        sb.append("\"pointer_index\":").append(pointerIndex == null ? "null" : pointerIndex).append(",");
        sb.append("\"target_name\":").append(targetName == null ? "null" : jsonStr(targetName)).append(",");
        sb.append("\"variables\":").append(toJsonMap(variables));
        sb.append("}");
        System.err.println(sb);
    }

    public static void reset() {
        stepCounter = 0;
    }

    private static String jsonStr(String s) {
        if (s == null) return "null";
        return "\"" + s.replace("\\", "\\\\")
                .replace("\"", "\\\"")
                .replace("\n", "\\n")
                .replace("\r", "\\r") + "\"";
    }

    private static String toJsonMap(Map<String, Object> map) {
        if (map == null) return "{}";
        StringBuilder sb = new StringBuilder("{");
        boolean first = true;
        for (Map.Entry<String, Object> e : map.entrySet()) {
            if (!first) sb.append(",");
            first = false;
            sb.append(jsonStr(e.getKey())).append(":").append(toJsonVal(e.getValue()));
        }
        sb.append("}");
        return sb.toString();
    }

    private static String toJsonVal(Object v) {
        if (v == null) return "null";
        if (v instanceof Number || v instanceof Boolean) return v.toString();
        if (v instanceof int[] arr) {
            return Arrays.toString(arr);
        }
        if (v instanceof double[] arr) {
            return Arrays.toString(arr);
        }
        if (v instanceof String[] arr) {
            StringBuilder sb = new StringBuilder("[");
            for (int i = 0; i < arr.length; i++) {
                if (i > 0) sb.append(",");
                sb.append(jsonStr(arr[i]));
            }
            return sb.append("]").toString();
        }
        if (v instanceof Collection<?> col) {
            StringBuilder sb = new StringBuilder("[");
            int i = 0;
            for (Object item : col) {
                if (i++ > 0) sb.append(",");
                sb.append(toJsonVal(item));
            }
            return sb.append("]").toString();
        }
        return jsonStr(String.valueOf(v));
    }
}
