package top.taku.oracle;

import android.app.Activity;
import android.os.Bundle;
import android.text.InputType;
import android.text.TextUtils;
import android.text.method.HideReturnsTransformationMethod;
import android.text.method.PasswordTransformationMethod;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowManager;
import android.view.inputmethod.EditorInfo;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.TextView;
import android.widget.Toast;

import org.json.JSONArray;
import org.json.JSONObject;

import java.net.URL;

public class AiConfigActivity extends Activity {
    private EditText etProvider;
    private EditText etBaseUrl;
    private TextView tvFormat;
    private EditText etApiKey;
    private EditText etModel;
    private TextView tvKeyToggle;
    private TextView tvTestStatus;
    private TextView btnTest;
    private TextView btnSave;

    private String format = AiStore.FORMAT_CHAT;
    private boolean keyVisible = false;
    private boolean testing = false;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        // 保护 API Key 页面：禁止截屏/录屏
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);
        Ui.applyCreamSystemBars(this);

        LinearLayout body = Ui.creamBody(this);

        TextView intro = Ui.tv(this,
                "使用你自己的 AI 接口。以下配置仅保存在本机，仅用于你发起的 AI 解读请求；六爻与塔罗共用这一份配置。",
                13, Ui.CREAM_SUB);
        intro.setLineSpacing(Ui.dp(this, 4), 1.0f);
        body.addView(intro);

        LinearLayout card = Ui.creamCard(this);
        card.setPadding(Ui.dp(this, 18), Ui.dp(this, 4), Ui.dp(this, 18), Ui.dp(this, 22));
        LinearLayout.LayoutParams cardLp = Ui.matchWrap(this, 16);
        body.addView(card, cardLp);

        // 供应商名字
        card.addView(fieldLabel("供应商名称"));
        etProvider = new EditText(this);
        Ui.styleCreamField(etProvider, this, InputType.TYPE_CLASS_TEXT);
        etProvider.setHint("供应商名字");
        etProvider.setImeOptions(EditorInfo.IME_ACTION_NEXT);
        card.addView(etProvider, Ui.matchWrap());

        // Base URL
        card.addView(fieldLabel("Base URL"));
        etBaseUrl = new EditText(this);
        Ui.styleCreamField(etBaseUrl, this, InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_URI);
        etBaseUrl.setHint("https://api.example.com/v1");
        etBaseUrl.setImeOptions(EditorInfo.IME_ACTION_NEXT);
        card.addView(etBaseUrl, Ui.matchWrap());

        // API 格式
        card.addView(fieldLabel("API 格式"));
        LinearLayout formatBox = new LinearLayout(this);
        formatBox.setOrientation(LinearLayout.HORIZONTAL);
        formatBox.setGravity(Gravity.CENTER_VERTICAL);
        formatBox.setPadding(Ui.dp(this, 14), Ui.dp(this, 12), Ui.dp(this, 10), Ui.dp(this, 12));
        formatBox.setBackground(Ui.shape(Ui.CREAM_CARD_SOFT, Ui.CREAM_STROKE_SOFT, Ui.dp(this, 1), Ui.dp(this, 12)));
        formatBox.setClickable(true);
        formatBox.setFocusable(true);
        formatBox.setOnClickListener(v -> showFormatPicker());

        tvFormat = Ui.tv(this, AiStore.formatLabel(format), 15, Ui.CREAM_TITLE);
        formatBox.addView(tvFormat, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        formatBox.addView(Ui.icon(this, R.drawable.ic_chevron_right, 0xFFA08B6B, 22),
                new LinearLayout.LayoutParams(Ui.dp(this, 22), Ui.dp(this, 22)));
        card.addView(formatBox, Ui.matchWrap());

        TextView formatHint = Ui.tv(this,
                "可选：anthropic、chat completions、responses。App 会自动拼接对应协议路径。",
                11.5f, Ui.CREAM_SUB);
        formatHint.setLineSpacing(Ui.dp(this, 3), 1.0f);
        card.addView(formatHint, Ui.matchWrap(this, 8));

        // API Key
        card.addView(fieldLabel("API Key"));
        LinearLayout keyRow = new LinearLayout(this);
        keyRow.setOrientation(LinearLayout.HORIZONTAL);
        keyRow.setGravity(Gravity.CENTER_VERTICAL);

        etApiKey = new EditText(this);
        Ui.styleCreamField(etApiKey, this, InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_PASSWORD);
        etApiKey.setHint("输入 API Key");
        etApiKey.setImeOptions(EditorInfo.IME_ACTION_NEXT);
        etApiKey.setTransformationMethod(PasswordTransformationMethod.getInstance());
        keyRow.addView(etApiKey, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));

        tvKeyToggle = Ui.tvMed(this, "显示", 13, 0xFF8F5A16);
        tvKeyToggle.setPadding(Ui.dp(this, 12), Ui.dp(this, 12), Ui.dp(this, 4), Ui.dp(this, 12));
        tvKeyToggle.setClickable(true);
        tvKeyToggle.setOnClickListener(v -> toggleKeyVisibility());
        keyRow.addView(tvKeyToggle);
        card.addView(keyRow, Ui.matchWrap());

        // 模型
        card.addView(fieldLabel("AI 模型"));
        etModel = new EditText(this);
        Ui.styleCreamField(etModel, this, InputType.TYPE_CLASS_TEXT);
        etModel.setHint("模型 ID");
        etModel.setImeOptions(EditorInfo.IME_ACTION_DONE);
        etModel.setOnEditorActionListener((v, actionId, event) -> {
            if (actionId == EditorInfo.IME_ACTION_DONE) {
                save();
                return true;
            }
            return false;
        });
        card.addView(etModel, Ui.matchWrap());

        TextView note = Ui.tv(this,
                "· 保存后立即生效，无需重启 App。\n· API Key 仅保存在本机，只会发送到你填写的 Base URL。\n· 塔罗与六爻共用这一份 AI 配置，AI 解读不限制调用次数。",
                12, Ui.CREAM_SUB);
        note.setLineSpacing(Ui.dp(this, 4), 1.0f);
        body.addView(note, Ui.matchWrap(this, 16));

        // 测试连接 + 保存配置
        LinearLayout btnRow = new LinearLayout(this);
        btnRow.setOrientation(LinearLayout.HORIZONTAL);
        btnRow.setGravity(Gravity.CENTER_VERTICAL);
        LinearLayout.LayoutParams brp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, Ui.dp(this, 52));
        brp.topMargin = Ui.dp(this, 22);
        body.addView(btnRow, brp);

        btnTest = Ui.outlineButton(this, "测试连接", this::testConnection);
        btnRow.addView(btnTest, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.MATCH_PARENT, 1f));

        View gap = new View(this);
        btnRow.addView(gap, new LinearLayout.LayoutParams(Ui.dp(this, 12), 1));

        btnSave = Ui.saveButton(this, "保存配置", this::save);
        btnRow.addView(btnSave, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.MATCH_PARENT, 1f));

        tvTestStatus = Ui.tv(this, "", 12.5f, Ui.CREAM_SUB);
        tvTestStatus.setGravity(Gravity.CENTER);
        tvTestStatus.setLineSpacing(Ui.dp(this, 3), 1.0f);
        tvTestStatus.setVisibility(View.GONE);
        body.addView(tvTestStatus, Ui.matchWrap(this, 12));

        LinearLayout root = Ui.creamRootWithTopBar(this, "AI 接口配置", this::finish, body);
        setContentView(root);

        loadConfig();
    }

    private TextView fieldLabel(String text) {
        TextView t = Ui.tvMed(this, text, 13, Ui.CREAM_ACCENT_DARK);
        t.setLayoutParams(Ui.fieldLabelLp(this));
        return t;
    }

    private void loadConfig() {
        AiStore.Config cfg = AiStore.load(this);
        etProvider.setText(cfg.provider);
        etBaseUrl.setText(cfg.baseUrl);
        format = cfg.format == null ? AiStore.FORMAT_CHAT : cfg.format;
        if (!AiStore.FORMAT_ANTHROPIC.equals(format) && !AiStore.FORMAT_CHAT.equals(format)
                && !AiStore.FORMAT_RESPONSES.equals(format)) {
            format = AiStore.FORMAT_CHAT;
        }
        tvFormat.setText(AiStore.formatLabel(format));
        etApiKey.setText(cfg.apiKey);
        etModel.setText(cfg.model);
        etProvider.setSelection(etProvider.getText().length());
        etBaseUrl.setSelection(etBaseUrl.getText().length());
        etApiKey.setSelection(etApiKey.getText().length());
        etModel.setSelection(etModel.getText().length());
    }

    private void showFormatPicker() {
        final String[] labels = {"anthropic", "chat completions", "responses"};
        final String[] values = {AiStore.FORMAT_ANTHROPIC, AiStore.FORMAT_CHAT, AiStore.FORMAT_RESPONSES};
        Ui.Click[] actions = new Ui.Click[labels.length];
        for (int i = 0; i < labels.length; i++) {
            final String v = values[i];
            actions[i] = () -> {
                format = v;
                tvFormat.setText(AiStore.formatLabel(format));
            };
        }
        Ui.showLightMenuDialog(this, "选择 API 格式", labels, actions);
    }

    private void toggleKeyVisibility() {
        keyVisible = !keyVisible;
        if (keyVisible) {
            etApiKey.setTransformationMethod(HideReturnsTransformationMethod.getInstance());
            tvKeyToggle.setText("隐藏");
        } else {
            etApiKey.setTransformationMethod(PasswordTransformationMethod.getInstance());
            tvKeyToggle.setText("显示");
        }
        etApiKey.setSelection(etApiKey.getText().length());
    }

    /** 校验表单并构造配置；校验失败时 Toast 提示并聚焦对应输入框，返回 null。 */
    private AiStore.Config buildConfigFromFields() {
        String provider = etProvider.getText().toString().trim();
        String baseUrl = etBaseUrl.getText().toString().trim();
        String apiKey = etApiKey.getText().toString().trim();
        String model = etModel.getText().toString().trim();

        if (provider.isEmpty()) {
            toastAndFocus("请填写供应商名字", etProvider);
            return null;
        }
        if (baseUrl.isEmpty()) {
            toastAndFocus("请填写 Base URL", etBaseUrl);
            return null;
        }
        if (!isValidBaseUrl(baseUrl)) {
            toastAndFocus("Base URL 格式不正确，需以 http:// 或 https:// 开头", etBaseUrl);
            return null;
        }
        if (!AiStore.FORMAT_ANTHROPIC.equals(format) && !AiStore.FORMAT_CHAT.equals(format)
                && !AiStore.FORMAT_RESPONSES.equals(format)) {
            format = AiStore.FORMAT_CHAT;
        }
        if (apiKey.isEmpty()) {
            toastAndFocus("请填写 API Key", etApiKey);
            return null;
        }
        if (TextUtils.isEmpty(model)) {
            toastAndFocus("请填写模型 ID", etModel);
            return null;
        }

        AiStore.Config cfg = new AiStore.Config();
        cfg.provider = provider;
        cfg.baseUrl = baseUrl;
        cfg.format = format;
        cfg.apiKey = apiKey;
        cfg.model = model;
        return cfg;
    }

    private void save() {
        if (testing) return;
        AiStore.Config cfg = buildConfigFromFields();
        if (cfg == null) return;
        AiStore.save(this, cfg);
        Toast.makeText(this, "AI 接口配置已保存", Toast.LENGTH_SHORT).show();
        finish();
    }

    private void testConnection() {
        if (testing) return;
        final AiStore.Config cfg = buildConfigFromFields();
        if (cfg == null) return;

        String reqJson;
        try {
            JSONObject req = new JSONObject();
            JSONArray msgs = new JSONArray();
            msgs.put(new JSONObject().put("role", "user").put("content", "请只回复：连接成功"));
            req.put("messages", msgs);
            req.put("stream", false);
            req.put("maxTokens", 256);
            req.put("temperature", 0.2);
            reqJson = req.toString();
        } catch (Exception e) {
            showTestStatus("连接失败：构造测试请求失败", Ui.CREAM_ERROR);
            return;
        }

        testing = true;
        btnTest.setEnabled(false);
        btnSave.setEnabled(false);
        btnTest.setAlpha(0.65f);
        btnSave.setAlpha(0.65f);
        btnTest.setText("测试中…");
        showTestStatus("正在测试 AI 接口连接…", Ui.CREAM_SUB);

        AiClient.chatWithConfig(cfg, reqJson, new AiClient.Callback() {
            @Override
            public void onDelta(String text) {
                // 测试连接使用非流式请求，忽略增量
            }

            @Override
            public void onDone(final String fullText) {
                runOnUiThread(() -> finishTest(true, fullText));
            }

            @Override
            public void onError(final String message) {
                runOnUiThread(() -> finishTest(false, message));
            }
        });
    }

    private void finishTest(boolean ok, String detail) {
        if (isFinishing() || isDestroyed()) return;
        testing = false;
        btnTest.setEnabled(true);
        btnSave.setEnabled(true);
        btnTest.setAlpha(1f);
        btnSave.setAlpha(1f);
        btnTest.setText("测试连接");

        String clean = detail == null ? "" : detail.replaceAll("\\s+", " ").trim();
        if (clean.length() > 90) clean = clean.substring(0, 90) + "…";
        if (ok) {
            showTestStatus("连接成功" + (clean.isEmpty() ? "" : "：" + clean), Ui.CREAM_SUCCESS);
            Toast.makeText(this, "AI 接口连接成功", Toast.LENGTH_SHORT).show();
        } else {
            showTestStatus("连接失败：" + clean, Ui.CREAM_ERROR);
            Toast.makeText(this, "AI 接口连接失败", Toast.LENGTH_SHORT).show();
        }
    }

    private void showTestStatus(String text, int color) {
        tvTestStatus.setVisibility(View.VISIBLE);
        tvTestStatus.setText(text);
        tvTestStatus.setTextColor(color);
    }

    private boolean isValidBaseUrl(String value) {
        try {
            URL u = new URL(value);
            String protocol = u.getProtocol();
            if (!"http".equalsIgnoreCase(protocol) && !"https".equalsIgnoreCase(protocol)) return false;
            if (u.getUserInfo() != null) return false; // 禁止在 URL 中内嵌用户名/密码
            if (u.getQuery() != null || u.getRef() != null) return false; // 禁止查询参数/片段，避免路径拼接异常
            String host = u.getHost();
            return host != null && !host.trim().isEmpty();
        } catch (Exception e) {
            return false;
        }
    }

    private void toastAndFocus(String msg, EditText et) {
        Toast.makeText(this, msg, Toast.LENGTH_SHORT).show();
        et.requestFocus();
    }
}
