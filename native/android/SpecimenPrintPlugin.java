package com.artianova.specimen;

import android.content.Context;
import android.print.PrintAttributes;
import android.print.PrintManager;
import android.webkit.WebView;

import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * Apre la stampa di sistema sulla pagina mostrata dall'app, con il formato carta scelto.
 * Dalla finestra di stampa di Android si salva in PDF o si manda a una stampante.
 */
@CapacitorPlugin(name = "SpecimenPrint")
public class SpecimenPrintPlugin extends Plugin {

    @PluginMethod
    public void print(PluginCall call) {
        final String name = call.getString("name", "Specimen");
        final String format = call.getString("format", "a4");

        getActivity().runOnUiThread(() -> {
            try {
                WebView webView = getBridge().getWebView();
                PrintManager manager = (PrintManager) getActivity().getSystemService(Context.PRINT_SERVICE);
                PrintAttributes.MediaSize size = PrintAttributes.MediaSize.ISO_A4;
                if ("a5".equals(format)) size = PrintAttributes.MediaSize.ISO_A5;
                if ("a6".equals(format)) size = PrintAttributes.MediaSize.ISO_A6;
                PrintAttributes attributes = new PrintAttributes.Builder()
                    .setMediaSize(size)
                    .setMinMargins(PrintAttributes.Margins.NO_MARGINS)
                    .build();
                manager.print(name, webView.createPrintDocumentAdapter(name), attributes);
                call.resolve();
            } catch (Exception e) {
                call.reject(e.getMessage() != null ? e.getMessage() : "print failed");
            }
        });
    }
}
