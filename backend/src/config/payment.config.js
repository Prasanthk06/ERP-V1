
import ApiError from "../utils/ApiError.js";

export const COUNTRY_CURRENCY_MAP = Object.freeze({
    US: "USD",
    CA: "CAD"
});

export const ALLOWED_COUNTRIES = Object.freeze([
    "US",
    "CA"
]);

export const ALLOWED_CURRENCIES = Object.freeze([
    "USD",
    "CAD"
]);

export const validateBillingCountry = (country) => {

    const normalizedCountry =
        String(country || "").trim().toUpperCase();

    if (!ALLOWED_COUNTRIES.includes(normalizedCountry)) {

        throw new ApiError(
            403,
            "Payments are currently supported only in the United States and Canada."
        );

    }

    return normalizedCountry;

};

export const getBillingCurrency = (country) => {

    const validCountry = validateBillingCountry(country);

    return COUNTRY_CURRENCY_MAP[validCountry];

};

export const validatePaymentRegion = (country, currency) => {

    const validCountry = validateBillingCountry(country);

    const expectedCurrency = getBillingCurrency(validCountry);

    if (currency !== expectedCurrency) {

        throw new ApiError(
            400,
            `Billing currency for ${validCountry} must be ${expectedCurrency}.`
        );

    }

    return true;

};
