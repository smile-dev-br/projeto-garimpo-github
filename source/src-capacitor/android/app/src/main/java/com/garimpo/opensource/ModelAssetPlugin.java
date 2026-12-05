package com.garimpo.opensource;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.security.MessageDigest;

// llama.cpp needs a real file path. The APK does not carry the models (~1.9 GB): the first
// time one is needed it is downloaded into filesDir, checked against its SHA-256, and used
// from there afterwards (`npm run model:push` puts it there over USB instead).
// Progress goes to the app as "download" events: { name, received, total }.
@CapacitorPlugin(name = "ModelAsset")
public class ModelAssetPlugin extends Plugin {

    @PluginMethod
    public void ensure(PluginCall call) {
        String name = call.getString("name");
        String url = call.getString("url");
        String sha256 = call.getString("sha256");
        if (name == null || name.isEmpty() || name.contains("/")) {
            call.reject("Nome de modelo inválido.");
            return;
        }

        getBridge().execute(() -> {
            File target = new File(getContext().getFilesDir(), name);
            try {
                if (!target.exists() || target.length() == 0) {
                    if (url == null || !url.startsWith("https://")) {
                        call.reject("O modelo " + name + " não está no aparelho.");
                        return;
                    }
                    download(name, url, sha256, target);
                }
                JSObject result = new JSObject();
                result.put("path", target.getAbsolutePath());
                call.resolve(result);
            } catch (Exception e) {
                call.reject("Não foi possível baixar o modelo: " + e.getMessage(), e);
            }
        });
    }

    // Writes to a temp file first so an interrupted download never looks complete.
    private void download(String name, String url, String sha256, File target) throws Exception {
        File partial = new File(target.getPath() + ".part");
        HttpURLConnection connection = openFollowingRedirects(url);
        try {
            long total = connection.getContentLengthLong();
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            try (InputStream in = connection.getInputStream();
                 OutputStream out = new FileOutputStream(partial)) {
                byte[] buffer = new byte[1 << 20];
                long received = 0;
                int shown = -1;
                int read;
                while ((read = in.read(buffer)) != -1) {
                    out.write(buffer, 0, read);
                    digest.update(buffer, 0, read);
                    received += read;
                    int percent = total > 0 ? (int) (received * 100 / total) : 0;
                    if (percent != shown) {
                        shown = percent;
                        JSObject progress = new JSObject();
                        progress.put("name", name);
                        progress.put("received", received);
                        progress.put("total", total > 0 ? total : received + 1);
                        notifyListeners("download", progress);
                    }
                }
            }
            if (sha256 != null && !sha256.equalsIgnoreCase(hex(digest.digest()))) {
                throw new Exception("o arquivo baixado veio corrompido");
            }
            if (!partial.renameTo(target)) throw new Exception("falha ao gravar " + target.getName());
        } catch (Exception e) {
            partial.delete();
            throw e;
        } finally {
            connection.disconnect();
        }
    }

    // Hugging Face answers with a redirect to its file servers; HttpURLConnection follows
    // redirects on its own only within the same host, so they are followed here.
    private HttpURLConnection openFollowingRedirects(String address) throws Exception {
        for (int hops = 0; hops < 5; hops++) {
            HttpURLConnection connection = (HttpURLConnection) new URL(address).openConnection();
            connection.setInstanceFollowRedirects(false);
            connection.setConnectTimeout(30000);
            connection.setReadTimeout(60000);
            int status = connection.getResponseCode();
            if (status >= 300 && status < 400) {
                String next = connection.getHeaderField("Location");
                connection.disconnect();
                address = new URL(new URL(address), next).toString();
                continue;
            }
            if (status != 200) {
                connection.disconnect();
                throw new Exception("HTTP " + status);
            }
            return connection;
        }
        throw new Exception("redirecionamentos demais");
    }

    private static String hex(byte[] bytes) {
        StringBuilder text = new StringBuilder();
        for (byte b : bytes) text.append(String.format("%02x", b));
        return text.toString();
    }
}
