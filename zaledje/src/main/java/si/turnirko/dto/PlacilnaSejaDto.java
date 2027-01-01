/* Naslov, kamor vmesnik preusmeri brskalnik (Stripe Checkout ali Billing Portal).
   Pri registraciji je naslov lahko prazen: zePlacana pomeni, da je racun s to
   e-posto ze placan in caka samo kodo, ki je ravnokar odsla na naslov. */
package si.turnirko.dto;

public record PlacilnaSejaDto(String url, boolean zePlacana) {

    public PlacilnaSejaDto(String url) {
        this(url, false);
    }

    public static PlacilnaSejaDto brezPlacila() {
        return new PlacilnaSejaDto(null, true);
    }
}
