package com.matrozkereso.app;

import android.os.CancellationSignal;
import androidx.core.content.ContextCompat;
import androidx.credentials.Credential;
import androidx.credentials.CredentialManager;
import androidx.credentials.CredentialManagerCallback;
import androidx.credentials.CustomCredential;
import androidx.credentials.GetCredentialRequest;
import androidx.credentials.GetCredentialResponse;
import androidx.credentials.exceptions.GetCredentialCancellationException;
import androidx.credentials.exceptions.GetCredentialException;
import androidx.credentials.exceptions.NoCredentialException;
import com.getcapacitor.JSObject;
import com.getcapacitor.Logger;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.android.libraries.identity.googleid.GetSignInWithGoogleOption;
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential;

// Natív Google-belépés (lib/native-auth.ts). A Google a webnézetben tiltja a belépést, ezért a telefon saját
// fiókválasztója (Credential Manager) kéri el az azonosítót (ID token), és az oldal ezzel léptet be a Supabase-ben.
//
// serverClientId: a Google Cloud webes kliense (ennek szól az azonosító, ez van a Supabase-ben). Hogy az app
// kérhet-e, azt a Google a csomagnév és az aláírás SHA-1 ujjlenyomata alapján dönti el (androidos kliensek a
// Google Cloudban, változatonként és aláíró kulcsonként egy).
// nonce: a véletlen érték SHA-256 kivonata, változatlanul kerül az azonosítóba.
//
// Hibakódok az oldal felé: CANCELLED (bezárta az ablakot), NO_ACCOUNT, FAILED, INVALID.
@CapacitorPlugin(name = "NativeAuth")
public class NativeAuthPlugin extends Plugin {

    @PluginMethod
    public void google(PluginCall call) {
        String serverClientId = call.getString("serverClientId");
        String nonce = call.getString("nonce");
        if (serverClientId == null || serverClientId.isEmpty() || nonce == null || nonce.isEmpty()) {
            call.reject("Hiányzik a kliensazonosító vagy a nonce.", "INVALID");
            return;
        }

        // A „Belépés Google-lel” gombhoz való változat: mindig megmutatja a fiókválasztót (több fióknál is).
        GetSignInWithGoogleOption option = new GetSignInWithGoogleOption.Builder(serverClientId).setNonce(nonce).build();
        GetCredentialRequest request = new GetCredentialRequest.Builder().addCredentialOption(option).build();
        CredentialManager manager = CredentialManager.create(getContext());

        manager.getCredentialAsync(
            getActivity(),
            request,
            new CancellationSignal(),
            ContextCompat.getMainExecutor(getContext()),
            new CredentialManagerCallback<GetCredentialResponse, GetCredentialException>() {
                @Override
                public void onResult(GetCredentialResponse response) {
                    Credential credential = response.getCredential();
                    if (
                        credential instanceof CustomCredential &&
                        GoogleIdTokenCredential.TYPE_GOOGLE_ID_TOKEN_CREDENTIAL.equals(credential.getType())
                    ) {
                        try {
                            GoogleIdTokenCredential google = GoogleIdTokenCredential.createFrom(credential.getData());
                            JSObject result = new JSObject();
                            result.put("idToken", google.getIdToken());
                            call.resolve(result);
                        } catch (Exception e) {
                            Logger.error("NativeAuth", "Hibás Google-azonosító", e);
                            call.reject("A Google-azonosító nem olvasható.", "FAILED");
                        }
                        return;
                    }
                    call.reject("Váratlan belépési adat: " + credential.getType(), "FAILED");
                }

                @Override
                public void onError(GetCredentialException e) {
                    if (e instanceof GetCredentialCancellationException) {
                        call.reject("A belépés megszakadt.", "CANCELLED");
                    } else if (e instanceof NoCredentialException) {
                        call.reject("Nincs Google-fiók a telefonon.", "NO_ACCOUNT");
                    } else {
                        Logger.error("NativeAuth", "Google-belépés hiba: " + e.getType(), e);
                        call.reject(e.getMessage() != null ? e.getMessage() : "A Google-belépés nem sikerült.", "FAILED");
                    }
                }
            }
        );
    }
}
