package com.atrium.notes;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.android.gms.auth.api.identity.AuthorizationRequest;
import com.google.android.gms.auth.api.identity.Identity;
import com.google.android.gms.common.api.Scope;
import java.util.ArrayList;
import java.util.List;

/**
 * Gets a fresh Google access token for Calendar and Drive without showing any screen,
 * as long as the person has already allowed those scopes once (through Firebase sign-in).
 * If Google needs the person to agree again, it rejects with code NEEDS_CONSENT and the
 * web code asks them to tap "Reconnect Google".
 */
@CapacitorPlugin(name = "AtriumGoogle")
public class AtriumGooglePlugin extends Plugin {

    @PluginMethod
    public void authorize(PluginCall call) {
        List<Scope> scopes = new ArrayList<>();
        try {
            JSArray arr = call.getArray("scopes");
            if (arr != null) {
                for (Object o : arr.toList()) scopes.add(new Scope(String.valueOf(o)));
            }
        } catch (Exception e) {
            call.reject("Bad scopes", "BAD_INPUT");
            return;
        }
        if (scopes.isEmpty()) {
            call.reject("No scopes given", "BAD_INPUT");
            return;
        }
        AuthorizationRequest request = AuthorizationRequest.builder().setRequestedScopes(scopes).build();
        Identity.getAuthorizationClient(getActivity())
            .authorize(request)
            .addOnSuccessListener(result -> {
                if (result.hasResolution() || result.getAccessToken() == null) {
                    call.reject("Google needs you to allow access again", "NEEDS_CONSENT");
                    return;
                }
                JSObject ret = new JSObject();
                ret.put("accessToken", result.getAccessToken());
                call.resolve(ret);
            })
            .addOnFailureListener(e -> call.reject(e.getMessage() == null ? "Authorization failed" : e.getMessage(), "FAILED"));
    }
}
