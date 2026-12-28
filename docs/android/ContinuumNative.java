package com.continuum.language;

import android.Manifest;
import android.content.Context;
import android.content.SharedPreferences;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.security.KeyStore;
import java.security.MessageDigest;
import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;

@CapacitorPlugin(name="ContinuumNative",permissions={
    @Permission(alias="microphone", strings={Manifest.permission.RECORD_AUDIO})
})
public final class ContinuumNative extends Plugin {
    private SharedPreferences preferences() {
        return getContext().getSharedPreferences("continuum_session_v1", Context.MODE_PRIVATE);
    }
    private String alias(PluginCall call) throws Exception {
        String origin=call.getString("origin");
        if(origin==null) throw new IllegalArgumentException();
        URI uri=new URI(origin);
        if(!"https".equals(uri.getScheme())||uri.getHost()==null||uri.getUserInfo()!=null||
           uri.getRawQuery()!=null||uri.getRawFragment()!=null||!"".equals(uri.getRawPath()))
            throw new IllegalArgumentException();
        byte[] digest=MessageDigest.getInstance("SHA-256").digest(origin.getBytes(StandardCharsets.UTF_8));
        return "continuum.v1."+Base64.encodeToString(digest,Base64.NO_WRAP|Base64.URL_SAFE);
    }
    private SecretKey key(String alias,boolean create) throws Exception {
        KeyStore store=KeyStore.getInstance("AndroidKeyStore");
        store.load(null);
        if(store.containsAlias(alias)) return (SecretKey)store.getKey(alias,null);
        if(!create) throw new IllegalStateException();
        KeyGenerator generator=KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES,"AndroidKeyStore");
        generator.init(new KeyGenParameterSpec.Builder(alias,KeyProperties.PURPOSE_ENCRYPT|KeyProperties.PURPOSE_DECRYPT)
            .setBlockModes(KeyProperties.BLOCK_MODE_GCM).setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE).setKeySize(256).build());
        return generator.generateKey();
    }
    @PluginMethod public synchronized void saveSession(PluginCall call) {
        try {
            String alias=alias(call),token=call.getString("token");
            if(token==null||!token.matches("[A-Za-z0-9_-]{43}")) throw new IllegalArgumentException();
            Cipher cipher=Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.ENCRYPT_MODE,key(alias,true));
            cipher.updateAAD(alias.getBytes(StandardCharsets.UTF_8));
            String value=Base64.encodeToString(cipher.getIV(),Base64.NO_WRAP)+":"+
                Base64.encodeToString(cipher.doFinal(token.getBytes(StandardCharsets.UTF_8)),Base64.NO_WRAP);
            if(!preferences().edit().putString(alias,value).commit())throw new IllegalStateException();
            call.resolve();
        } catch(Exception e) {call.reject("Unable to save secure session");}
    }
    @PluginMethod public synchronized void readSession(PluginCall call) {
        try {
            String alias=alias(call),value=preferences().getString(alias,null);
            JSObject result=new JSObject();
            if(value!=null) {
                String[] parts=value.split(":",-1);
                Cipher cipher=Cipher.getInstance("AES/GCM/NoPadding");
                cipher.init(Cipher.DECRYPT_MODE,key(alias,false),new GCMParameterSpec(128,Base64.decode(parts[0],Base64.NO_WRAP)));
                cipher.updateAAD(alias.getBytes(StandardCharsets.UTF_8));
                String token=new String(cipher.doFinal(Base64.decode(parts[1],Base64.NO_WRAP)),StandardCharsets.UTF_8);
                if(!token.matches("[A-Za-z0-9_-]{43}"))throw new IllegalStateException();
                result.put("token",token);
            }
            call.resolve(result);
        }catch(Exception e){call.reject("Unable to read secure session");}
    }
    @PluginMethod public synchronized void clearSession(PluginCall call) {
        try {
            String alias=alias(call);
            if(!preferences().edit().remove(alias).commit())throw new IllegalStateException();
            KeyStore store=KeyStore.getInstance("AndroidKeyStore");store.load(null);store.deleteEntry(alias);
            call.resolve();
        }catch(Exception e){call.reject("Unable to clear secure session");}
    }
    @PluginMethod public void prepareAudio(PluginCall call) {
        if(getPermissionState("microphone")==PermissionState.GRANTED)call.resolve();
        else requestPermissionForAlias("microphone",call,"microphoneResult");
    }
    @PermissionCallback private void microphoneResult(PluginCall call) {
        if(getPermissionState("microphone")==PermissionState.GRANTED)call.resolve();
        else call.reject("Microphone permission not granted");
    }
    // Android WebView owns media playback and capture. JS stops tracks on release.
    // Full audio focus/interruption behavior requires physical device validation.
    @PluginMethod public void preparePlayback(PluginCall call) {call.resolve();}
    @PluginMethod public void releaseAudio(PluginCall call) {call.resolve();}
}
