/**
 * ============================================================================
 * api-bridge.js
 * ตัวกลางเชื่อมต่อ GitHub Pages <-> Google Apps Script (GS_02_LineBot_Inbox.gs)
 * หน้าที่:
 *   1. จำลองคำสั่ง google.script.run ให้ส่งข้อมูลผ่าน fetch() ไปยัง doPost(e)
 *      ของ Google Apps Script โดยอัตโนมัติ (รองรับทั้ง withSuccessHandler,
 *      withFailureHandler และ withUserObject)
 *   2. จำลอง google.script.url และ google.script.history สำหรับการทำงานบน GitHub Pages
 *   3. ป้องกันปัญหา CORS ของ Google Apps Script ด้วย Content-Type: text/plain
 * ============================================================================
 */

// URL ของ Google Apps Script Web App (ลงท้ายด้วย /exec)
const GAS_API_URL = "https://script.google.com/macros/s/AKfycbxjZxyLOaUo-TuGrV_Vzi5bR9Ozd6JRwb3IcXxRRo6pmhGHY01kgcmOXInlLh_vG6FG/exec";

(function () {
  // หากเปิดหน้าเว็บผ่าน script.google.com โดยตรง ให้ใช้ระบบดั้งเดิมของ Google
  if (window.google && window.google.script && window.google.script.run) {
    return;
  }

  /**
   * สร้างตัวเรียกฟังก์ชันฝั่ง Apps Script แบบ Proxy เพื่อรองรับการต่อเมธอดแบบลูกโซ่
   * @param {Function|null} successHandler - ฟังก์ชันรับผลลัพธ์เมื่อสำเร็จ
   * @param {Function|null} failureHandler - ฟังก์ชันรับข้อผิดพลาดเมื่อล้มเหลว
   * @param {*} userObject - ข้อมูลเสริมที่ส่งผ่าน withUserObject()
   * @returns {Proxy} ออบเจ็กต์จำลอง google.script.run
   */
  function createRunner(successHandler, failureHandler, userObject) {
    return new Proxy({}, {
      get: function (_, prop) {
        // รองรับการตั้งค่าฟังก์ชันรับผลลัพธ์เมื่อสำเร็จ
        if (prop === "withSuccessHandler") {
          return function (fn) {
            return createRunner(fn, failureHandler, userObject);
          };
        }

        // รองรับการตั้งค่าฟังก์ชันรับข้อผิดพลาด
        if (prop === "withFailureHandler") {
          return function (fn) {
            return createRunner(successHandler, fn, userObject);
          };
        }

        // รองรับการแนบออบเจ็กต์ผู้ใช้ส่งต่อให้ Handler
        if (prop === "withUserObject") {
          return function (obj) {
            return createRunner(successHandler, failureHandler, obj);
          };
        }

        // ป้องกันการถูกมองเป็น Promise โดยบังเอิญ
        if (prop === "then" || prop === "catch" || prop === "finally") {
          return undefined;
        }

        // ส่งคำสั่งเรียกฟังก์ชันไปยัง doPost(e) ของ Google Apps Script
        return function () {
          var args = Array.prototype.slice.call(arguments);
          var actionName = String(prop);

          // ตรวจสอบความถูกต้องของ URL ก่อนส่งคำขอ
          if (!GAS_API_URL || GAS_API_URL.indexOf("http") !== 0) {
            var configErr = new Error("ยังไม่ได้ตั้งค่า GAS_API_URL ในไฟล์ api-bridge.js");
            if (typeof failureHandler === "function") {
              failureHandler(configErr, userObject);
            } else {
              console.error("[GAS Bridge Config Error]:", configErr);
            }
            return;
          }

          // แปลงข้อมูลส่งเป็น JSON อย่างปลอดภัย
          var requestBody;
          try {
            requestBody = JSON.stringify({
              action: actionName,
              args: args
            });
          } catch (serializeErr) {
            var serError = new Error("ไม่สามารถแปลงพารามิเตอร์สำหรับฟังก์ชัน " + actionName + " เป็น JSON ได้: " + serializeErr.message);
            if (typeof failureHandler === "function") {
              failureHandler(serError, userObject);
            } else {
              console.error("[GAS Bridge Serialize Error]:", serError);
            }
            return;
          }

          // ยิงคำขอแบบ POST ด้วย text/plain เพื่อหลีกเลี่ยง Preflight CORS ของ Apps Script
          fetch(GAS_API_URL, {
            method: "POST",
            redirect: "follow",
            headers: {
              "Content-Type": "text/plain;charset=utf-8"
            },
            body: requestBody
          })
            .then(function (response) {
              return response.text().then(function (text) {
                var json;
                try {
                  json = JSON.parse(text);
                } catch (parseErr) {
                  throw new Error(
                    "Apps Script ไม่ได้ส่งค่ากลับเป็น JSON (กรุณาตรวจสอบว่า Deploy เวอร์ชันล่าสุดแล้ว และตั้งสิทธิ์การเข้าถึงเป็น 'ทุกคน/Anyone'): " +
                    String(text || "").slice(0, 150)
                  );
                }

                if (!response.ok || json.ok === false) {
                  throw new Error(json.error || json.message || "เกิดข้อผิดพลาดจากฝั่งเซิร์ฟเวอร์");
                }

                return json.data;
              });
            })
            .then(function (data) {
              if (typeof successHandler === "function") {
                try {
                  successHandler(data, userObject);
                } catch (cbErr) {
                  console.error("[GAS Bridge SuccessHandler Error - " + actionName + "]:", cbErr);
                }
              }
            })
            .catch(function (err) {
              if (typeof failureHandler === "function") {
                try {
                  failureHandler(err, userObject);
                } catch (cbErr) {
                  console.error("[GAS Bridge FailureHandler Error - " + actionName + "]:", cbErr);
                }
              } else {
                console.error("[GAS Bridge Error - " + actionName + "]:", err);
              }
            });
        };
      }
    });
  }

  /**
   * แปลง URL ปัจจุบันให้อยู่ในโครงสร้างเดียวกับ google.script.url.getLocation
   * @returns {{hash: string, parameter: Object, parameters: Object}}
   */
  function buildLocationObject() {
    var searchParams = new URLSearchParams(window.location.search);
    var parameter = {};
    var parameters = {};

    searchParams.forEach(function (value, key) {
      if (!(key in parameter)) {
        parameter[key] = value;
      }
      if (!parameters[key]) {
        parameters[key] = [];
      }
      parameters[key].push(value);
    });

    return {
      hash: window.location.hash ? window.location.hash.replace(/^#/, "") : "",
      parameter: parameter,
      parameters: parameters
    };
  }

  /**
   * สร้าง URL ใหม่สำหรับจำลอง google.script.history.push / replace
   * @param {Object} params - พารามิเตอร์ Query String
   * @param {string} hash - ค่า Hash ท้าย URL
   * @returns {string} URL ฉบับสมบูรณ์
   */
  function buildNewUrl(params, hash) {
    var url = new URL(window.location.href);
    url.search = "";
    if (params && typeof params === "object") {
      Object.keys(params).forEach(function (key) {
        var val = params[key];
        if (Array.isArray(val)) {
          val.forEach(function (v) {
            url.searchParams.append(key, v);
          });
        } else if (val !== undefined && val !== null) {
          url.searchParams.set(key, String(val));
        }
      });
    }
    url.hash = hash ? "#" + String(hash).replace(/^#/, "") : "";
    return url.toString();
  }

  // ติดตั้งออบเจ็กต์จำลองเข้าสู่ window.google.script
  window.google = window.google || {};
  window.google.script = window.google.script || {};
  window.google.script.run = createRunner(null, null, undefined);

  window.google.script.url = {
    getLocation: function (callback) {
      if (typeof callback === "function") {
        callback(buildLocationObject());
      }
    }
  };

  window.google.script.history = {
    push: function (stateObject, params, hash) {
      try {
        window.history.pushState(stateObject || {}, "", buildNewUrl(params, hash));
      } catch (err) {
        console.error("[GAS Bridge History Push Error]:", err);
      }
    },
    replace: function (stateObject, params, hash) {
      try {
        window.history.replaceState(stateObject || {}, "", buildNewUrl(params, hash));
      } catch (err) {
        console.error("[GAS Bridge History Replace Error]:", err);
      }
    },
    setChangeHandler: function (callback) {
      window.addEventListener("popstate", function (e) {
        if (typeof callback === "function") {
          callback({
            state: e.state,
            location: buildLocationObject()
          });
        }
      });
    }
  };
})();
