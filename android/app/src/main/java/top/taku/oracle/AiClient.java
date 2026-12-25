package top.taku.oracle;

import android.content.Context;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.SocketTimeoutException;
import java.net.URL;
import java.net.UnknownHostException;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.ThreadFactory;

/**
 * 原生 AI 请求模块：支持 anthropic / chat completions / responses 三种格式。
 * 所有网络访问仅发生在这里（以及打开系统浏览器时）。
 */
public final class AiClient {
    public interface Callback {
        void onDelta(String text);
        void onDone(String fullText);
        void onError(String message);
    }

    private static final int CONNECT_TIMEOUT_MS = 20_000;
    private static final int READ_TIMEOUT_MS = 180_000;
    /** 非流式响应体上限（约 1MB，4096 tokens 的正常解读远小于此值）。 */
    private static final int MAX_RESPONSE_BYTES = 1_000_000;
    /** 流式累计输出上限，防止异常/恶意服务端无限输出导致内存耗尽。 */
    private static final int MAX_STREAM_CHARS = 2_000_000;
    /** 单行 SSE/NDJSON 上限，防止单行超大 JSON 造成解析内存峰值。 */
    private static final int MAX_SSE_LINE_CHARS = 1_000_000;

    private static final ExecutorService EXECUTOR = Executors.newCachedThreadPool(new ThreadFactory() {
        @Override
        public Thread newThread(Runnable r) {
            Thread t = new Thread(r, "daku-ai");
            t.setDaemon(true);
            return t;
        }
    });

    private AiClient() {}

    private static final class ApiException extends Exception {
        ApiException(String message) {
            super(message);
        }
    }

    private static final class ChatRequest {
        final JSONArray messages;
        final int maxTokens;
        final double temperature;
        final boolean stream;

        ChatRequest(JSONArray messages, int maxTokens, double temperature, boolean stream) {
            this.messages = messages;
            this.maxTokens = maxTokens;
            this.temperature = temperature;
            this.stream = stream;
        }

        static ChatRequest parse(String json) throws JSONException {
            JSONObject o = new JSONObject(json == null || json.trim().isEmpty() ? "{}" : json);
            JSONArray arr = o.optJSONArray("messages");
            if (arr == null || arr.length() == 0) throw new JSONException("缺少 messages");
            int maxTokens = o.optInt("maxTokens", 2500);
            if (maxTokens < 32) maxTokens = 32;
            if (maxTokens > 16384) maxTokens = 16384;
            double temperature = o.optDouble("temperature", 0.7);
            if (Double.isNaN(temperature) || temperature < 0) temperature = 0.7;
            if (temperature > 2) temperature = 2;
            return new ChatRequest(arr, maxTokens, temperature, o.optBoolean("stream", false));
        }
    }

    public static void chat(Context context, String requestId, String requestJson, Callback callback) {
        AiStore.Config cfg = AiStore.load(context);
        if (cfg == null || !cfg.isComplete()) {
            callback.onError("尚未配置 AI 接口，请到「设置 → AI 接口配置」填写供应商、Base URL、API Key 与模型。");
            return;
        }
        startChat(cfg, requestJson, callback);
    }

    /** 使用显式配置发起请求（用于「AI 接口配置」页的测试连接，不要求先保存）。 */
    public static void chatWithConfig(final AiStore.Config cfg, String requestJson, Callback callback) {
        if (cfg == null || !cfg.isComplete()) {
            callback.onError("请先完整填写供应商名字、Base URL、API Key 与模型 ID。");
            return;
        }
        startChat(cfg, requestJson, callback);
    }

    private static void startChat(final AiStore.Config cfg, String requestJson, final Callback callback) {
        final ChatRequest req;
        try {
            req = ChatRequest.parse(requestJson);
        } catch (Exception e) {
            callback.onError("AI 请求参数错误：" + safeMessage(e));
            return;
        }
        EXECUTOR.execute(new Runnable() {
            @Override
            public void run() {
                try {
                    String full = doRequest(cfg, req, callback);
                    callback.onDone(full == null ? "" : full);
                } catch (ApiException e) {
                    callback.onError(e.getMessage());
                } catch (UnknownHostException e) {
                    callback.onError("无法连接 AI 接口：域名解析失败（请检查 Base URL 或网络连接）");
                } catch (SocketTimeoutException e) {
                    callback.onError("AI 请求超时，请稍后重试");
                } catch (IOException e) {
                    callback.onError("无法连接 AI 接口：" + safeMessage(e));
                } catch (Exception e) {
                    callback.onError("AI 请求失败：" + safeMessage(e));
                }
            }
        });
    }

    private static String doRequest(AiStore.Config cfg, ChatRequest req, Callback cb) throws Exception {
        String format = cfg.format;
        String url = buildUrl(cfg.baseUrl, format);
        JSONObject body = buildBody(cfg, format, req);

        HttpURLConnection conn = (HttpURLConnection) new URL(url).openConnection();
        try {
            conn.setConnectTimeout(CONNECT_TIMEOUT_MS);
            conn.setReadTimeout(READ_TIMEOUT_MS);
            conn.setRequestMethod("POST");
            conn.setDoOutput(true);
            conn.setDoInput(true);
            conn.setUseCaches(false);
            conn.setInstanceFollowRedirects(false);
            conn.setRequestProperty("Content-Type", "application/json; charset=utf-8");
            conn.setRequestProperty("Accept", req.stream ? "text/event-stream" : "application/json");
            conn.setRequestProperty("User-Agent", "DakuOracle/1.7 (Android)");
            if (AiStore.FORMAT_ANTHROPIC.equals(format)) {
                conn.setRequestProperty("x-api-key", cfg.apiKey.trim());
                conn.setRequestProperty("anthropic-version", "2023-06-01");
            } else {
                conn.setRequestProperty("Authorization", "Bearer " + cfg.apiKey.trim());
            }

            byte[] payload = body.toString().getBytes(StandardCharsets.UTF_8);
            // 不启用 fixed-length streaming：让 HttpURLConnection 缓冲并自动带 Content-Length，
            // 这样 4xx/5xx 响应时可以稳定读取 errorStream 里的供应商错误信息。
            try (OutputStream os = conn.getOutputStream()) {
                os.write(payload);
                os.flush();
            }

            int code = conn.getResponseCode();
            if (code < 200 || code >= 300) {
                String errorBody = "";
                InputStream es = conn.getErrorStream();
                if (es != null) {
                    try {
                        errorBody = readAllLimited(es, 64 * 1024);
                    } finally {
                        closeQuietly(es);
                    }
                }
                throw new ApiException(formatHttpError(code, extractErrorFromBody(errorBody)));
            }

            InputStream in = conn.getInputStream();
            if (in == null) throw new ApiException("AI 接口没有返回内容");
            try {
                if (req.stream) {
                    return readStreaming(in, cb);
                }
                String text = readAllLimited(in, MAX_RESPONSE_BYTES);
                return parseNonStreamingText(text);
            } finally {
                closeQuietly(in);
            }
        } finally {
            conn.disconnect();
        }
    }

    private static JSONObject buildBody(AiStore.Config cfg, String format, ChatRequest req) throws JSONException {
        JSONArray allMessages = new JSONArray();
        JSONArray anthropicMessages = new JSONArray();
        JSONArray responsesInput = new JSONArray();
        StringBuilder system = new StringBuilder();

        for (int i = 0; i < req.messages.length(); i++) {
            JSONObject m = req.messages.optJSONObject(i);
            if (m == null) continue;
            String role = m.optString("role", "user").trim();
            if (role.isEmpty()) role = "user";
            String content = contentToText(m.opt("content"));
            JSONObject cm = new JSONObject();
            cm.put("role", role);
            cm.put("content", content);
            allMessages.put(cm);

            if ("system".equals(role) || "developer".equals(role)) {
                if (system.length() > 0) system.append("\n\n");
                system.append(content);
            } else {
                String mappedRole = "assistant".equals(role) ? "assistant" : "user";
                if (!content.isEmpty()) {
                    JSONObject am = new JSONObject();
                    am.put("role", mappedRole);
                    am.put("content", content);
                    anthropicMessages.put(am);

                    JSONObject rm = new JSONObject();
                    rm.put("role", mappedRole);
                    rm.put("content", content);
                    responsesInput.put(rm);
                }
            }
        }

        JSONObject body = new JSONObject();
        body.put("model", cfg.model.trim());
        body.put("stream", req.stream);

        if (AiStore.FORMAT_ANTHROPIC.equals(format)) {
            if (anthropicMessages.length() == 0) throw new JSONException("消息内容为空");
            body.put("max_tokens", req.maxTokens);
            body.put("temperature", req.temperature);
            if (system.length() > 0) body.put("system", system.toString());
            body.put("messages", anthropicMessages);
        } else if (AiStore.FORMAT_RESPONSES.equals(format)) {
            if (responsesInput.length() == 0) throw new JSONException("消息内容为空");
            if (system.length() > 0) body.put("instructions", system.toString());
            body.put("input", responsesInput);
            body.put("max_output_tokens", req.maxTokens);
            // 不传 temperature：部分 Responses 模型（推理模型）不接受该参数，省略可提高兼容性
        } else {
            if (allMessages.length() == 0) throw new JSONException("消息内容为空");
            body.put("messages", allMessages);
            body.put("max_tokens", req.maxTokens);
            body.put("temperature", req.temperature);
        }
        return body;
    }

    private static String buildUrl(String baseUrl, String format) {
        String b = trimTrailingSlash(baseUrl.trim());
        if (AiStore.FORMAT_ANTHROPIC.equals(format)) {
            if (b.endsWith("/v1/messages") || b.endsWith("/messages")) return b;
            if (b.endsWith("/v1")) return b + "/messages";
            return b + "/v1/messages";
        }
        if (AiStore.FORMAT_RESPONSES.equals(format)) {
            if (b.endsWith("/responses")) return b;
            return b + "/responses";
        }
        if (b.endsWith("/chat/completions")) return b;
        return b + "/chat/completions";
    }

    private static String trimTrailingSlash(String s) {
        int end = s.length();
        while (end > 0 && s.charAt(end - 1) == '/') end--;
        return s.substring(0, end);
    }

    private static String parseNonStreamingText(String text) throws ApiException {
        String trimmed = text == null ? "" : text.trim();
        if (trimmed.isEmpty()) throw new ApiException("AI 返回为空");
        try {
            JSONObject o = new JSONObject(trimmed);
            String extracted = extractNonStreamText(o);
            if (extracted != null && !extracted.isEmpty()) return extracted;
            String err = extractErrorMessage(o);
            if (err != null && !err.isEmpty()) throw new ApiException("AI 服务返回错误：" + err);
            throw new ApiException("AI 返回为空，请检查模型名称与接口格式");
        } catch (JSONException e) {
            // 兼容极少数直接返回纯文本的代理服务
            if (trimmed.startsWith("data:") || trimmed.startsWith("<")) {
                throw new ApiException("AI 返回格式异常，请检查 Base URL 与 API 格式是否匹配");
            }
            return trimmed;
        }
    }

    private static String readStreaming(InputStream in, Callback cb) throws Exception {
        StringBuilder raw = new StringBuilder();
        StringBuilder full = new StringBuilder();
        String fallbackFinal = null;

        try (BufferedReader br = new BufferedReader(new InputStreamReader(in, StandardCharsets.UTF_8), 8192)) {
            String line;
            while ((line = br.readLine()) != null) {
                if (line.length() > MAX_SSE_LINE_CHARS) throw new ApiException("AI 返回内容过大");
                if (raw.length() < 2_500_000) raw.append(line).append('\n');
                String trimmed = line.trim();
                String payload = null;
                if (trimmed.startsWith("data:")) {
                    payload = trimmed.substring(5).trim();
                } else if (trimmed.startsWith("{") && trimmed.endsWith("}")) {
                    // 兼容没有 data: 前缀的 NDJSON / 单行 JSON
                    payload = trimmed;
                }
                if (payload == null || payload.isEmpty() || "[DONE]".equals(payload)) continue;

                JSONObject o;
                try {
                    o = new JSONObject(payload);
                } catch (JSONException ignore) {
                    continue;
                }

                String type = o.optString("type", "");
                boolean errorLike = o.has("error") || "error".equals(type) || "response.failed".equals(type);
                if (errorLike) {
                    String err = extractErrorMessage(o);
                    if (err == null || err.isEmpty()) err = "未知错误";
                    throw new ApiException("AI 服务返回错误：" + err);
                }

                if ("response.completed".equals(type) || "response.incomplete".equals(type)) {
                    JSONObject resp = o.optJSONObject("response");
                    String t = extractResponsesText(resp);
                    if (t != null && !t.isEmpty()) {
                        if (t.length() > MAX_STREAM_CHARS) throw new ApiException("AI 返回内容过大");
                        fallbackFinal = t;
                    }
                    continue;
                }

                String delta = extractStreamDelta(o);
                if (delta != null && !delta.isEmpty()) {
                    if (full.length() + delta.length() > MAX_STREAM_CHARS) {
                        throw new ApiException("AI 返回内容过大");
                    }
                    full.append(delta);
                    safeDelta(cb, delta);
                }
            }
        }

        if (full.length() == 0 && fallbackFinal != null && !fallbackFinal.isEmpty()) {
            full.append(fallbackFinal);
            safeDelta(cb, fallbackFinal);
        }
        if (full.length() > 0) return full.toString();

        // 某些代理忽略 stream=true，直接返回普通 JSON
        String rawTrim = raw.toString().trim();
        if (!rawTrim.isEmpty()) {
            boolean parsedJson = false;
            try {
                JSONObject o = new JSONObject(rawTrim);
                parsedJson = true;
                String err = extractErrorMessage(o);
                String t = extractNonStreamText(o);
                if (t != null && !t.isEmpty()) {
                    if (t.length() > MAX_STREAM_CHARS) throw new ApiException("AI 返回内容过大");
                    safeDelta(cb, t);
                    return t;
                }
                if (err != null && !err.isEmpty()) throw new ApiException("AI 服务返回错误：" + err);
            } catch (JSONException ignored) {
                // 逐行再兜底解析一次 data: 行
                String recovered = recoverFromDataLines(rawTrim);
                if (recovered.length() > MAX_STREAM_CHARS) throw new ApiException("AI 返回内容过大");
                if (!recovered.isEmpty()) {
                    safeDelta(cb, recovered);
                    return recovered;
                }
            }
            if (!parsedJson && !rawTrim.contains("data:") && !rawTrim.startsWith("<")) {
                if (rawTrim.length() > MAX_STREAM_CHARS) throw new ApiException("AI 返回内容过大");
                safeDelta(cb, rawTrim);
                return rawTrim;
            }
        }
        throw new ApiException("AI 返回为空，请检查模型名称与接口格式");
    }

    private static String recoverFromDataLines(String raw) {
        StringBuilder sb = new StringBuilder();
        String[] lines = raw.split("\\r?\\n");
        for (String line : lines) {
            String trimmed = line.trim();
            if (!trimmed.startsWith("data:")) continue;
            String payload = trimmed.substring(5).trim();
            if (payload.isEmpty() || "[DONE]".equals(payload)) continue;
            try {
                JSONObject o = new JSONObject(payload);
                String d = extractStreamDelta(o);
                if (d != null && !d.isEmpty()) sb.append(d);
            } catch (JSONException ignored) {
            }
        }
        return sb.toString();
    }

    private static void safeDelta(Callback cb, String text) {
        try {
            cb.onDelta(text);
        } catch (Exception ignored) {
        }
    }

    private static String extractStreamDelta(JSONObject o) {
        if (o == null) return "";

        // OpenAI Chat Completions 流
        JSONArray choices = o.optJSONArray("choices");
        if (choices != null && choices.length() > 0) {
            JSONObject c = choices.optJSONObject(0);
            if (c != null) {
                JSONObject delta = c.optJSONObject("delta");
                if (delta != null) {
                    String t = contentToText(delta.opt("content"));
                    if (!t.isEmpty()) return t;
                    Object textObj = delta.opt("text");
                    if (textObj instanceof String && !((String) textObj).isEmpty()) return (String) textObj;
                }
                JSONObject msg = c.optJSONObject("message");
                if (msg != null) {
                    String t = contentToText(msg.opt("content"));
                    if (!t.isEmpty()) return t;
                }
                Object textObj = c.opt("text");
                if (textObj instanceof String && !((String) textObj).isEmpty()) return (String) textObj;
            }
        }

        String type = o.optString("type", "");

        // OpenAI Responses 流
        if ("response.output_text.delta".equals(type) || type.endsWith(".output_text.delta")
                || "response.content_part.delta".equals(type)) {
            Object d = o.opt("delta");
            if (d instanceof String) return (String) d;
            if (d instanceof JSONObject) {
                JSONObject dj = (JSONObject) d;
                String t = contentToText(dj.opt("text"));
                if (!t.isEmpty()) return t;
                Object inner = dj.opt("delta");
                if (inner instanceof String) return (String) inner;
            }
        }

        // Anthropic Messages 流
        if (type.endsWith("content_block_delta")) {
            JSONObject delta = o.optJSONObject("delta");
            if (delta != null) {
                Object text = delta.opt("text");
                if (text instanceof String) return (String) text;
            }
        }
        if (type.endsWith("content_block_start")) {
            JSONObject cb = o.optJSONObject("content_block");
            if (cb != null) {
                Object text = cb.opt("text");
                if (text instanceof String) return (String) text;
            }
        }
        if (type.endsWith("message_start")) {
            JSONObject msg = o.optJSONObject("message");
            if (msg != null) {
                String t = contentToText(msg.opt("content"));
                if (!t.isEmpty()) return t;
            }
        }

        // 通用兜底
        if (type.isEmpty()) {
            Object d = o.opt("delta");
            if (d instanceof String) return (String) d;
            if (d instanceof JSONObject) {
                String t = contentToText(((JSONObject) d).opt("text"));
                if (!t.isEmpty()) return t;
            }
            Object textObj = o.opt("text");
            if (textObj instanceof String) return (String) textObj;
        }
        return "";
    }

    private static String extractNonStreamText(JSONObject o) {
        if (o == null) return "";

        // Chat Completions
        JSONArray choices = o.optJSONArray("choices");
        if (choices != null && choices.length() > 0) {
            JSONObject c = choices.optJSONObject(0);
            if (c != null) {
                JSONObject msg = c.optJSONObject("message");
                if (msg != null) {
                    String t = contentToText(msg.opt("content"));
                    if (!t.isEmpty()) return t;
                }
                String t = contentToText(c.opt("text"));
                if (!t.isEmpty()) return t;
            }
        }

        // Responses
        String resp = extractResponsesText(o);
        if (!resp.isEmpty()) return resp;

        // Anthropic Messages
        String c = contentToText(o.opt("content"));
        if (!c.isEmpty()) return c;

        // 通用兜底
        Object outputText = o.opt("output_text");
        if (outputText instanceof String && !((String) outputText).isEmpty()) return (String) outputText;

        JSONObject msg = o.optJSONObject("message");
        if (msg != null) {
            String t = contentToText(msg.opt("content"));
            if (!t.isEmpty()) return t;
        }
        if (!(o.opt("message") instanceof JSONObject)) {
            Object m = o.opt("message");
            if (m instanceof String) return (String) m;
        }
        return "";
    }

    private static String extractResponsesText(JSONObject o) {
        if (o == null) return "";
        Object direct = o.opt("output_text");
        if (direct instanceof String && !((String) direct).isEmpty()) return (String) direct;

        JSONArray output = o.optJSONArray("output");
        if (output == null) return "";
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < output.length(); i++) {
            JSONObject item = output.optJSONObject(i);
            if (item == null) continue;
            String type = item.optString("type", "");
            if ("message".equals(type) || item.has("content")) {
                String part = contentToText(item.opt("content"));
                if (!part.isEmpty()) sb.append(part);
            } else if ("output_text".equals(type) || "text".equals(type)) {
                String part = contentToText(item.opt("text"));
                if (!part.isEmpty()) sb.append(part);
            }
        }
        return sb.toString();
    }

    /** 把 content（字符串 / 内容块数组 / 对象）转成纯文本。 */
    private static String contentToText(Object content) {
        if (content == null || content == JSONObject.NULL) return "";
        if (content instanceof String) return (String) content;
        if (content instanceof JSONArray) {
            StringBuilder sb = new StringBuilder();
            JSONArray arr = (JSONArray) content;
            for (int i = 0; i < arr.length(); i++) {
                Object item = arr.opt(i);
                if (item instanceof String) {
                    sb.append((String) item);
                } else if (item instanceof JSONObject) {
                    JSONObject jo = (JSONObject) item;
                    String type = jo.optString("type", "");
                    Object text = jo.opt("text");
                    if (text != null && text != JSONObject.NULL && !(text instanceof JSONObject) && !(text instanceof JSONArray)) {
                        if (type.isEmpty() || type.contains("text") || "message".equals(type)) {
                            sb.append(contentToText(text));
                        }
                    } else if (jo.has("content")) {
                        sb.append(contentToText(jo.opt("content")));
                    }
                }
            }
            return sb.toString();
        }
        if (content instanceof JSONObject) {
            JSONObject jo = (JSONObject) content;
            if (jo.has("text")) return contentToText(jo.opt("text"));
            if (jo.has("content")) return contentToText(jo.opt("content"));
        }
        return "";
    }

    private static String extractErrorMessage(JSONObject o) {
        if (o == null) return null;
        String fromError = errorObjectToString(o.opt("error"));
        if (fromError != null && !fromError.isEmpty()) return fromError;

        String type = o.optString("type", "");
        if ("error".equals(type) || "response.failed".equals(type)) {
            JSONObject resp = o.optJSONObject("response");
            if (resp != null) {
                String m = errorObjectToString(resp.opt("error"));
                if (m != null && !m.isEmpty()) return m;
            }
            Object message = o.opt("message");
            if (message instanceof String && !((String) message).isEmpty()) return (String) message;
            if ("response.failed".equals(type)) return "响应失败";
        }
        Object msg = o.opt("message");
        if (msg instanceof String && !((String) msg).isEmpty()) return (String) msg;
        Object detail = o.opt("detail");
        if (detail instanceof String && !((String) detail).isEmpty()) return (String) detail;
        return null;
    }

    private static String errorObjectToString(Object err) {
        if (err == null || err == JSONObject.NULL) return null;
        if (err instanceof String) return (String) err;
        if (err instanceof JSONObject) {
            JSONObject e = (JSONObject) err;
            String m = e.optString("message", "");
            if (!m.isEmpty()) return m;
            String d = e.optString("detail", "");
            if (!d.isEmpty()) return d;
            Object nested = e.opt("error");
            if (nested != null) return errorObjectToString(nested);
            String t = e.optString("type", "");
            if (!t.isEmpty()) return t;
            return truncate(e.toString(), 300);
        }
        if (err instanceof JSONArray) {
            JSONArray arr = (JSONArray) err;
            for (int i = 0; i < arr.length(); i++) {
                String m = errorObjectToString(arr.opt(i));
                if (m != null && !m.isEmpty()) return m;
            }
        }
        return null;
    }

    private static String extractErrorFromBody(String body) {
        if (body == null) return null;
        String trimmed = body.trim();
        if (trimmed.isEmpty()) return null;
        try {
            if (trimmed.startsWith("[")) {
                JSONArray arr = new JSONArray(trimmed);
                if (arr.length() > 0) {
                    String m = errorObjectToString(arr.opt(0));
                    if (m != null && !m.isEmpty()) return m;
                }
            }
            JSONObject o = new JSONObject(trimmed);
            String m = extractErrorMessage(o);
            if (m != null && !m.isEmpty()) return truncate(m, 300);
        } catch (JSONException ignored) {
        }
        String plain = trimmed.replaceAll("<[^>]*>", " ").replaceAll("\\s+", " ").trim();
        return plain.isEmpty() ? null : truncate(plain, 300);
    }

    private static String formatHttpError(int code, String providerMessage) {
        String hint = "";
        if (code == 401 || code == 403) hint = "请检查 API Key 与接口权限";
        else if (code == 404) hint = "请检查 Base URL 与 API 格式是否匹配";
        else if (code >= 300 && code < 400) hint = "Base URL 发生了重定向，请填写最终地址";
        else if (code == 429) hint = "请求过于频繁或账户额度不足";
        else if (code >= 500) hint = "AI 服务端暂时异常，请稍后重试";
        StringBuilder sb = new StringBuilder("AI 请求失败（HTTP ").append(code).append("）");
        if (!hint.isEmpty()) sb.append("：").append(hint);
        if (providerMessage != null && !providerMessage.isEmpty()) {
            sb.append("；").append(truncate(providerMessage, 240));
        }
        return sb.toString();
    }

    private static String readAllLimited(InputStream in, int maxBytes) throws IOException, ApiException {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        byte[] buf = new byte[8192];
        int total = 0;
        int n;
        while ((n = in.read(buf)) != -1) {
            total += n;
            if (total > maxBytes) throw new ApiException("AI 返回内容过大");
            out.write(buf, 0, n);
        }
        return new String(out.toByteArray(), StandardCharsets.UTF_8);
    }

    private static void closeQuietly(InputStream in) {
        if (in != null) {
            try {
                in.close();
            } catch (IOException ignored) {
            }
        }
    }

    private static String truncate(String s, int max) {
        if (s == null) return "";
        if (s.length() <= max) return s;
        return s.substring(0, max) + "…";
    }

    private static String safeMessage(Throwable t) {
        if (t == null) return "未知错误";
        String m = t.getMessage();
        if (m == null || m.trim().isEmpty()) return t.getClass().getSimpleName();
        return truncate(m, 200);
    }
}
