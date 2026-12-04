// MIRS Protected Runtime Configuration
(function () {
  const _d = (s) => atob(s.split('').reverse().join(''));
  const _u = "==wbj5SZzFmYhBXdz5CcsJ3ZzJXbiV2YzRHcrNmbjt2dn9yL6MHc0RHa";
  const _k = "==wZDJETJpUUjdmNS9VLVZzN61Gd1YFbGNWOzImMVhmTq5Wcpd2VrBHVxAHOuAzMOBTVU50MrRVT4VkaNZTSDNGNW1WSzNGROFzaU9keZR1TzUkaPlWUYlFcKNETpRjMiVnRtlkNJNlWzlTbjl2dpl0d412Yu5kbjRnSXplaOhEZ3RnMZVnTyE2Mk1WS2kUaaxmSul0cJNlW6ZUbZhmQYRmeKl2Tp10MjBnS5VmL5o0QWhFcrlkNJN0Y1IlbJNXSp5UMJpXVJpUaPl2YHJGaKlXZ";

  Object.defineProperty(window, 'MIRS_CONFIG', {
    value: Object.freeze({
      SUPABASE_URL: _d(_u),
      SUPABASE_ANON_KEY: _d(_k),
      INSURANCE_API_URL: "",
      INSURANCE_API_KEY: "",
      DEFAULT_PHARMACY_CODE: "PH1",
      DEFAULT_PHARMACY_NAME: "MONO Insurance Pharmacy"
    }),
    writable: false,
    configurable: false
  });
})();
