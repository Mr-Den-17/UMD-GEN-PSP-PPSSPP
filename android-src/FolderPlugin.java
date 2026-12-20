package com.umdgen.psp;

import android.app.Activity;
import android.content.ContentResolver;
import android.content.Intent;
import android.database.Cursor;
import android.net.Uri;
import android.os.ParcelFileDescriptor;
import android.provider.DocumentsContract;
import android.util.Base64;
import android.webkit.MimeTypeMap;

import androidx.activity.result.ActivityResult;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;

import org.json.JSONArray;

import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.ByteBuffer;
import java.nio.channels.FileChannel;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicInteger;

/**
 * Selector de carpetas del sistema (SAF, "Usar esta carpeta") para:
 *  - escanear y leer por tramos la carpeta de un juego (modo Comprimir), y
 *  - guardar los resultados en una carpeta de destino,
 * sin necesitar el permiso "Acceso a todos los archivos".
 */
@CapacitorPlugin(name = "UmdFolder")
public class FolderPlugin extends Plugin {

    private static final String[] COLS = new String[] {
        DocumentsContract.Document.COLUMN_DOCUMENT_ID,
        DocumentsContract.Document.COLUMN_DISPLAY_NAME,
        DocumentsContract.Document.COLUMN_MIME_TYPE,
        DocumentsContract.Document.COLUMN_SIZE
    };
    private static final int MAX_CHUNK = 16 * 1024 * 1024;
    private static final int MAX_DEPTH = 32;

    /** "uriDelArbol|ruta/relativa" -> id del documento (se llena al escanear). */
    private final Map<String, String> ids = new ConcurrentHashMap<>();
    private final Map<Integer, Out> outs = new ConcurrentHashMap<>();

    /** Archivo de salida abierto: con descriptor (permite escribir en cualquier posición) o, si el proveedor no lo admite, un flujo secuencial. */
    private static final class Out {
        final ParcelFileDescriptor pfd;
        final FileChannel ch;
        final OutputStream os;

        Out(ParcelFileDescriptor pfd, FileChannel ch, OutputStream os) {
            this.pfd = pfd;
            this.ch = ch;
            this.os = os;
        }

        boolean seekable() {
            return ch != null;
        }
    }
    private final AtomicInteger nextId = new AtomicInteger(1);

    // ------------------------------------------------------------------ elegir carpeta

    @PluginMethod
    public void pick(PluginCall call) {
        boolean write = call.getBoolean("write", false);
        Intent i = new Intent(Intent.ACTION_OPEN_DOCUMENT_TREE);
        int flags = Intent.FLAG_GRANT_READ_URI_PERMISSION
            | Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION
            | Intent.FLAG_GRANT_PREFIX_URI_PERMISSION;
        if (write) flags |= Intent.FLAG_GRANT_WRITE_URI_PERMISSION;
        i.addFlags(flags);
        startActivityForResult(call, i, "pickResult");
    }

    @ActivityCallback
    private void pickResult(PluginCall call, ActivityResult result) {
        if (call == null) return;
        if (result.getResultCode() != Activity.RESULT_OK || result.getData() == null || result.getData().getData() == null) {
            call.reject("cancelled");
            return;
        }
        Uri u = result.getData().getData();
        boolean write = call.getBoolean("write", false);
        int fl = Intent.FLAG_GRANT_READ_URI_PERMISSION | (write ? Intent.FLAG_GRANT_WRITE_URI_PERMISSION : 0);
        try {
            getContext().getContentResolver().takePersistableUriPermission(u, fl);
        } catch (Exception ignored) {
        }
        JSObject o = new JSObject();
        o.put("uri", u.toString());
        o.put("name", lastName(DocumentsContract.getTreeDocumentId(u)));
        call.resolve(o);
    }

    // ------------------------------------------------------------------ escanear

    @PluginMethod
    public void scan(PluginCall call) {
        String s = call.getString("uri");
        if (s == null) {
            call.reject("Falta la carpeta");
            return;
        }
        try {
            Uri tree = Uri.parse(s);
            ContentResolver cr = getContext().getContentResolver();
            String root = DocumentsContract.getTreeDocumentId(tree);
            JSONArray files = new JSONArray();
            JSONArray dirs = new JSONArray();
            walk(cr, tree, root, "", 0, files, dirs);
            JSObject o = new JSObject();
            o.put("files", files);
            o.put("dirs", dirs);
            o.put("name", lastName(root));
            call.resolve(o);
        } catch (Exception e) {
            call.reject("No se pudo leer la carpeta: " + e.getMessage());
        }
    }

    private void walk(ContentResolver cr, Uri tree, String docId, String rel, int depth, JSONArray files, JSONArray dirs) throws Exception {
        Uri kids = DocumentsContract.buildChildDocumentsUriUsingTree(tree, docId);
        Cursor c = cr.query(kids, COLS, null, null, null);
        if (c == null) return;
        try {
            while (c.moveToNext()) {
                String id = c.getString(0);
                String name = c.getString(1);
                String mime = c.getString(2);
                long size = c.isNull(3) ? 0 : c.getLong(3);
                String p = rel.isEmpty() ? name : rel + "/" + name;
                ids.put(tree + "|" + p, id);
                if (DocumentsContract.Document.MIME_TYPE_DIR.equals(mime)) {
                    dirs.put(p);
                    if (depth < MAX_DEPTH) walk(cr, tree, id, p, depth + 1, files, dirs);
                } else {
                    JSONArray f = new JSONArray();
                    f.put(p);
                    f.put(size);
                    files.put(f);
                }
            }
        } finally {
            c.close();
        }
    }

    // ------------------------------------------------------------------ leer por tramos

    @PluginMethod
    public void read(PluginCall call) {
        String s = call.getString("uri");
        String path = call.getString("path");
        if (s == null || path == null) {
            call.reject("Faltan datos");
            return;
        }
        try {
            // optLong acepta Integer y Long (PluginCall.getLong devuelve el valor por defecto si llega un Integer)
            long offset = call.getData().optLong("offset", 0L);
            long length = call.getData().optLong("length", 0L);
            if (offset < 0 || length < 0) {
                call.reject("Rango no válido");
                return;
            }
            Uri tree = Uri.parse(s);
            ContentResolver cr = getContext().getContentResolver();
            String id = docIdFor(cr, tree, path);
            if (id == null) {
                call.reject("No se encontró el archivo: " + path);
                return;
            }
            Uri doc = DocumentsContract.buildDocumentUriUsingTree(tree, id);
            byte[] buf = new byte[(int) Math.min(length, (long) MAX_CHUNK)];
            int got = buf.length == 0 ? 0 : readRange(cr, doc, offset, buf);
            JSObject o = new JSObject();
            o.put("data", Base64.encodeToString(buf, 0, got, Base64.NO_WRAP));
            o.put("length", got);
            call.resolve(o);
        } catch (Exception e) {
            call.reject("No se pudo leer: " + e.getMessage());
        }
    }

    private int readRange(ContentResolver cr, Uri doc, long offset, byte[] buf) throws Exception {
        ParcelFileDescriptor pfd = cr.openFileDescriptor(doc, "r");
        if (pfd != null) {
            try {
                FileInputStream fis = new FileInputStream(pfd.getFileDescriptor());
                FileChannel ch = fis.getChannel();
                ch.position(offset);
                ByteBuffer bb = ByteBuffer.wrap(buf);
                int total = 0;
                while (bb.hasRemaining()) {
                    int n = ch.read(bb);
                    if (n < 0) break;
                    total += n;
                }
                return total;
            } catch (IOException seekNotSupported) {
                // plan B más abajo (proveedores que no permiten posicionarse)
            } finally {
                closeQuietly(pfd);
            }
        }
        InputStream in = cr.openInputStream(doc);
        if (in == null) throw new IOException("No se pudo abrir el archivo");
        try {
            long left = offset;
            while (left > 0) {
                long n = in.skip(left);
                if (n <= 0) {
                    if (in.read() < 0) return 0;
                    n = 1;
                }
                left -= n;
            }
            int total = 0;
            while (total < buf.length) {
                int n = in.read(buf, total, buf.length - total);
                if (n < 0) break;
                total += n;
            }
            return total;
        } finally {
            in.close();
        }
    }

    // ------------------------------------------------------------------ escribir

    @PluginMethod
    public void open(PluginCall call) {
        String s = call.getString("uri");
        String path = call.getString("path");
        if (s == null || path == null || path.isEmpty()) {
            call.reject("Faltan datos");
            return;
        }
        try {
            Uri tree = Uri.parse(s);
            ContentResolver cr = getContext().getContentResolver();
            String[] parts = splitPath(path);
            String parentId = DocumentsContract.getTreeDocumentId(tree);
            for (int i = 0; i < parts.length - 1; i++) {
                parentId = ensureDir(cr, tree, parentId, parts[i]);
            }
            String fname = parts[parts.length - 1];
            String fileId = findChild(cr, tree, parentId, fname);
            Uri fileUri;
            if (fileId != null) {
                fileUri = DocumentsContract.buildDocumentUriUsingTree(tree, fileId);
            } else {
                Uri parent = DocumentsContract.buildDocumentUriUsingTree(tree, parentId);
                fileUri = DocumentsContract.createDocument(cr, parent, mimeFor(fname), fname);
                if (fileUri == null) throw new IOException("No se pudo crear " + fname);
                String real = queryName(cr, fileUri);
                if (real != null && !real.equals(fname)) {
                    Uri r = DocumentsContract.renameDocument(cr, fileUri, fname);
                    if (r != null) fileUri = r;
                }
            }
            ids.put(tree + "|" + joinPath(parts), DocumentsContract.getDocumentId(fileUri));
            Out out = openOut(cr, fileUri, fname);
            int h = nextId.getAndIncrement();
            outs.put(h, out);
            JSObject o = new JSObject();
            o.put("id", h);
            o.put("seekable", out.seekable());
            call.resolve(o);
        } catch (Exception e) {
            call.reject("No se pudo crear el archivo: " + e.getMessage());
        }
    }

    @PluginMethod
    public void write(PluginCall call) {
        try {
            Out out = outs.get(call.getData().optInt("id", -1));
            String data = call.getString("data");
            if (out == null || data == null) {
                call.reject("Archivo de destino no abierto");
                return;
            }
            byte[] b = Base64.decode(data, Base64.DEFAULT);
            if (out.ch != null) {
                ByteBuffer bb = ByteBuffer.wrap(b);
                while (bb.hasRemaining()) out.ch.write(bb);
            } else {
                out.os.write(b);
            }
            call.resolve();
        } catch (Exception e) {
            call.reject("No se pudo escribir: " + e.getMessage());
        }
    }

    /** Escribe en una posición concreta (sin mover la posición de escritura normal): se usa para rellenar el índice del CSO al final. */
    @PluginMethod
    public void writeAt(PluginCall call) {
        try {
            Out out = outs.get(call.getData().optInt("id", -1));
            String data = call.getString("data");
            long offset = call.getData().optLong("offset", -1L);
            if (out == null || data == null || offset < 0) {
                call.reject("Archivo de destino no abierto");
                return;
            }
            if (out.ch == null) {
                call.reject("Este destino no permite escribir en una posición concreta");
                return;
            }
            ByteBuffer bb = ByteBuffer.wrap(Base64.decode(data, Base64.DEFAULT));
            long p = offset;
            while (bb.hasRemaining()) p += out.ch.write(bb, p);
            call.resolve();
        } catch (Exception e) {
            call.reject("No se pudo escribir: " + e.getMessage());
        }
    }

    @PluginMethod
    public void close(PluginCall call) {
        try {
            Out out = outs.remove(call.getData().optInt("id", -1));
            if (out != null) {
                if (out.os != null) {
                    out.os.flush();
                    out.os.close();
                }
                // Solo se cierra el descriptor (él es el dueño); el canal se libera con él
                if (out.pfd != null) out.pfd.close();
            }
            call.resolve();
        } catch (Exception e) {
            call.reject("No se pudo cerrar el archivo: " + e.getMessage());
        }
    }

    @PluginMethod
    public void stat(PluginCall call) {
        String s = call.getString("uri");
        String path = call.getString("path");
        if (s == null || path == null) {
            call.reject("Faltan datos");
            return;
        }
        try {
            Uri tree = Uri.parse(s);
            ContentResolver cr = getContext().getContentResolver();
            String id = docIdFor(cr, tree, path);
            JSObject o = new JSObject();
            if (id == null) {
                o.put("exists", false);
                o.put("size", 0);
            } else {
                o.put("exists", true);
                o.put("size", querySize(cr, DocumentsContract.buildDocumentUriUsingTree(tree, id)));
            }
            call.resolve(o);
        } catch (Exception e) {
            call.reject("No se pudo consultar el archivo: " + e.getMessage());
        }
    }

    @PluginMethod
    public void remove(PluginCall call) {
        String s = call.getString("uri");
        String path = call.getString("path");
        if (s == null || path == null) {
            call.reject("Faltan datos");
            return;
        }
        try {
            Uri tree = Uri.parse(s);
            ContentResolver cr = getContext().getContentResolver();
            String id = docIdFor(cr, tree, path);
            ids.remove(tree + "|" + path);
            if (id != null) DocumentsContract.deleteDocument(cr, DocumentsContract.buildDocumentUriUsingTree(tree, id));
            call.resolve();
        } catch (Exception e) {
            call.reject("No se pudo borrar: " + e.getMessage());
        }
    }

    @PluginMethod
    public void rename(PluginCall call) {
        String s = call.getString("uri");
        String path = call.getString("path");
        String name = call.getString("name");
        if (s == null || path == null || name == null) {
            call.reject("Faltan datos");
            return;
        }
        try {
            Uri tree = Uri.parse(s);
            ContentResolver cr = getContext().getContentResolver();
            String id = docIdFor(cr, tree, path);
            if (id == null) {
                call.reject("No se encontró el archivo: " + path);
                return;
            }
            ids.remove(tree + "|" + path);
            Uri r = DocumentsContract.renameDocument(cr, DocumentsContract.buildDocumentUriUsingTree(tree, id), name);
            if (r == null) {
                call.reject("No se pudo renombrar");
                return;
            }
            call.resolve();
        } catch (Exception e) {
            call.reject("No se pudo renombrar: " + e.getMessage());
        }
    }

    // ------------------------------------------------------------------ utilidades

    private Out openOut(ContentResolver cr, Uri uri, String fname) throws IOException {
        ParcelFileDescriptor pfd = null;
        try {
            pfd = cr.openFileDescriptor(uri, "rwt");
            if (pfd != null) {
                FileChannel ch = new FileOutputStream(pfd.getFileDescriptor()).getChannel();
                ch.position(); // lanza una excepción si el destino no admite posicionarse (tuberías)
                return new Out(pfd, ch, null);
            }
        } catch (Exception e) {
            if (pfd != null) closeQuietly(pfd);
        }
        OutputStream os = cr.openOutputStream(uri, "wt");
        if (os == null) throw new IOException("No se pudo abrir " + fname + " para escribir");
        return new Out(null, null, os);
    }

    private String docIdFor(ContentResolver cr, Uri tree, String path) {
        String key = tree + "|" + path;
        String cached = ids.get(key);
        if (cached != null) return cached;
        String root = DocumentsContract.getTreeDocumentId(tree);
        String[] parts = splitPath(path);
        String cur = root;
        for (String part : parts) {
            cur = findChild(cr, tree, cur, part);
            if (cur == null) return null;
        }
        ids.put(key, cur);
        return cur;
    }

    private String findChild(ContentResolver cr, Uri tree, String parentId, String name) {
        Uri kids = DocumentsContract.buildChildDocumentsUriUsingTree(tree, parentId);
        Cursor c = cr.query(kids, COLS, null, null, null);
        if (c == null) return null;
        try {
            while (c.moveToNext()) {
                if (name.equals(c.getString(1))) return c.getString(0);
            }
        } finally {
            c.close();
        }
        return null;
    }

    private String ensureDir(ContentResolver cr, Uri tree, String parentId, String name) throws Exception {
        String id = findChild(cr, tree, parentId, name);
        if (id != null) return id;
        Uri parent = DocumentsContract.buildDocumentUriUsingTree(tree, parentId);
        Uri created = DocumentsContract.createDocument(cr, parent, DocumentsContract.Document.MIME_TYPE_DIR, name);
        if (created == null) throw new IOException("No se pudo crear la carpeta " + name);
        return DocumentsContract.getDocumentId(created);
    }

    private String queryName(ContentResolver cr, Uri doc) {
        Cursor c = cr.query(doc, new String[] {DocumentsContract.Document.COLUMN_DISPLAY_NAME}, null, null, null);
        if (c == null) return null;
        try {
            return c.moveToFirst() ? c.getString(0) : null;
        } finally {
            c.close();
        }
    }

    private long querySize(ContentResolver cr, Uri doc) {
        Cursor c = cr.query(doc, new String[] {DocumentsContract.Document.COLUMN_SIZE}, null, null, null);
        if (c == null) return 0;
        try {
            return c.moveToFirst() && !c.isNull(0) ? c.getLong(0) : 0;
        } finally {
            c.close();
        }
    }

    /** Evita que el sistema añada ".bin" al nombre: se usa el tipo MIME que corresponde a la extensión. */
    private static String mimeFor(String name) {
        int i = name.lastIndexOf('.');
        if (i >= 0 && i < name.length() - 1) {
            String m = MimeTypeMap.getSingleton().getMimeTypeFromExtension(name.substring(i + 1).toLowerCase(Locale.ROOT));
            if (m != null) return m;
        }
        return "application/octet-stream";
    }

    private static String[] splitPath(String path) {
        String[] raw = path.split("/");
        int n = 0;
        for (String r : raw) if (!r.isEmpty()) n++;
        String[] out = new String[n];
        int k = 0;
        for (String r : raw) if (!r.isEmpty()) out[k++] = r;
        return out;
    }

    private static String joinPath(String[] parts) {
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < parts.length; i++) {
            if (i > 0) sb.append('/');
            sb.append(parts[i]);
        }
        return sb.toString();
    }

    private static void closeQuietly(ParcelFileDescriptor pfd) {
        try {
            pfd.close();
        } catch (IOException ignored) {
        }
    }

    private static String lastName(String docId) {
        int i = docId.lastIndexOf('/');
        int j = docId.lastIndexOf(':');
        int k = Math.max(i, j);
        String n = k >= 0 ? docId.substring(k + 1) : docId;
        return n.isEmpty() ? "Carpeta" : n;
    }
}
