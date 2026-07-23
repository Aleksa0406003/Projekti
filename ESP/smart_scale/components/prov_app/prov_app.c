#include "prov_app.h"

#include <string.h>

#include "nvs.h"
#include "nvs_flash.h"

#include "esp_log.h"
#include "esp_wifi.h"
#include "esp_event.h"
#include "esp_netif.h"

#include "nimble/nimble_port.h"
#include "nimble/nimble_port_freertos.h"

#include "host/ble_hs.h"
#include "host/ble_gap.h"
#include "host/ble_gatt.h"

static const char *TAG = "PROV_APP";

#define WIFI_SSID_MAX 32
#define WIFI_PASS_MAX 64

static uint16_t conn_handle;

static char saved_ssid[WIFI_SSID_MAX];
static char saved_pass[WIFI_PASS_MAX];

static const ble_uuid128_t service_uuid =
    BLE_UUID128_INIT(
        0xab,0x90,0x78,0x56,
        0x34,0x12,
        0x34,0x12,
        0x34,0x12,
        0x78,0x56,0x34,0x12,0x56,0x34
    );

static const ble_uuid128_t wifi_char_uuid =
    BLE_UUID128_INIT(
        0xcd,0xab,0x00,0x00,
        0x34,0x12,
        0x34,0x12,
        0x34,0x12,
        0x78,0x56,0x34,0x12,0x56,0x34
    );

static uint16_t wifi_char_handle;

static void save_credentials(void)
{
    nvs_handle_t nvs;

    if (nvs_open("wifi", NVS_READWRITE, &nvs) == ESP_OK)
    {
        nvs_set_str(nvs, "ssid", saved_ssid);
        nvs_set_str(nvs, "pass", saved_pass);
        nvs_commit(nvs);
        nvs_close(nvs);

        ESP_LOGI(TAG, "WiFi credentials saved");
    }
}

static void load_credentials(void)
{
    nvs_handle_t nvs;

    size_t ssid_len = sizeof(saved_ssid);
    size_t pass_len = sizeof(saved_pass);

    if (nvs_open("wifi", NVS_READONLY, &nvs) == ESP_OK)
    {
        nvs_get_str(nvs, "ssid", saved_ssid, &ssid_len);
        nvs_get_str(nvs, "pass", saved_pass, &pass_len);

        nvs_close(nvs);

        ESP_LOGI(TAG, "Loaded SSID: %s", saved_ssid);
    }
}

static void wifi_scan(void)
{
    ESP_LOGI(TAG, "Scanning WiFi...");

    wifi_scan_config_t scan_config = {
        .show_hidden = true
    };

    esp_wifi_scan_start(&scan_config, true);

    uint16_t ap_count = 0;

    esp_wifi_scan_get_ap_num(&ap_count);

    wifi_ap_record_t ap_records[20];

    if (ap_count > 20)
        ap_count = 20;

    esp_wifi_scan_get_ap_records(&ap_count, ap_records);

    for (int i = 0; i < ap_count; i++)
    {
        ESP_LOGI(
            TAG,
            "[%d] %s RSSI:%d",
            i,
            (char *)ap_records[i].ssid,
            ap_records[i].rssi
        );
    }
}

static void wifi_connect(void)
{
    wifi_config_t wifi_config = {0};

    strcpy((char *)wifi_config.sta.ssid, saved_ssid);
    strcpy((char *)wifi_config.sta.password, saved_pass);

    ESP_ERROR_CHECK(esp_wifi_set_mode(WIFI_MODE_STA));
    ESP_ERROR_CHECK(esp_wifi_set_config(WIFI_IF_STA, &wifi_config));

    ESP_LOGI(TAG, "Connecting to WiFi: %s", saved_ssid);

    esp_wifi_connect();
}

static int wifi_char_access(
    uint16_t conn_handle_in,
    uint16_t attr_handle,
    struct ble_gatt_access_ctxt *ctxt,
    void *arg
)
{
    char rx[128] = {0};

    int len = OS_MBUF_PKTLEN(ctxt->om);

    memcpy(rx, ctxt->om->om_data, len);

    ESP_LOGI(TAG, "BLE RX: %s", rx);

    if (strncmp(rx, "SCAN", 4) == 0)
    {
        wifi_scan();
    }
    else if (strncmp(rx, "WIFI:", 5) == 0)
    {
        char *ssid = strtok(rx + 5, ",");
        char *pass = strtok(NULL, ",");

        if (ssid && pass)
        {
            strncpy(saved_ssid, ssid, WIFI_SSID_MAX);
            strncpy(saved_pass, pass, WIFI_PASS_MAX);

            ESP_LOGI(TAG, "SSID: %s", saved_ssid);
            ESP_LOGI(TAG, "PASS: %s", saved_pass);

            save_credentials();

            wifi_connect();
        }
    }

    return 0;
}

static const struct ble_gatt_svc_def gatt_svcs[] =
{
    {
        .type = BLE_GATT_SVC_TYPE_PRIMARY,
        .uuid = &service_uuid.u,

        .characteristics = (struct ble_gatt_chr_def[])
        {
            {
                .uuid = &wifi_char_uuid.u,
                .access_cb = wifi_char_access,
                .flags =
                    BLE_GATT_CHR_F_WRITE |
                    BLE_GATT_CHR_F_READ,
                .val_handle = &wifi_char_handle
            },

            {0}
        }
    },

    {0}
};

static int ble_gap_event(
    struct ble_gap_event *event,
    void *arg
)
{
    switch (event->type)
    {
        case BLE_GAP_EVENT_CONNECT:

            if (event->connect.status == 0)
            {
                conn_handle = event->connect.conn_handle;

                ESP_LOGI(TAG, "BLE Connected");
            }
            else
            {
                ESP_LOGI(TAG, "BLE Connect Failed");
            }

            break;

        case BLE_GAP_EVENT_DISCONNECT:

            ESP_LOGI(TAG, "BLE Disconnected");

            break;

        default:
            break;
    }

    return 0;
}

static void ble_advertise(void)
{
    struct ble_hs_adv_fields fields = {0};

    fields.flags =
        BLE_HS_ADV_F_DISC_GEN |
        BLE_HS_ADV_F_BREDR_UNSUP;

    const char *name = "ESP32_PROV";

    fields.name = (uint8_t *)name;
    fields.name_len = strlen(name);
    fields.name_is_complete = 1;

    ble_gap_adv_set_fields(&fields);

    struct ble_gap_adv_params adv_params = {0};

    adv_params.conn_mode = BLE_GAP_CONN_MODE_UND;
    adv_params.disc_mode = BLE_GAP_DISC_MODE_GEN;

    ble_gap_adv_start(
        BLE_OWN_ADDR_PUBLIC,
        NULL,
        BLE_HS_FOREVER,
        &adv_params,
        ble_gap_event,
        NULL
    );

    ESP_LOGI(TAG, "BLE Advertising Started");
}

static void ble_on_sync(void)
{
    ble_hs_id_infer_auto(0, NULL);

    ble_advertise();
}

static void ble_host_task(void *param)
{
    nimble_port_run();
}

static void wifi_init(void)
{
    esp_netif_init();

    esp_event_loop_create_default();

    esp_netif_create_default_wifi_sta();

    wifi_init_config_t cfg = WIFI_INIT_CONFIG_DEFAULT();

    esp_wifi_init(&cfg);

    esp_wifi_start();

    ESP_LOGI(TAG, "WiFi Initialized");
}

static void ble_init(void)
{
    nimble_port_init();

    ble_hs_cfg.sync_cb = ble_on_sync;

    ble_svc_gap_init();
    ble_svc_gatt_init();

    ble_gatts_count_cfg(gatt_svcs);
    ble_gatts_add_svcs(gatt_svcs);

    nimble_port_freertos_init(ble_host_task);

    ESP_LOGI(TAG, "BLE Initialized");
}

void prov_app_start(void)
{
    ESP_LOGI(TAG, "Starting Provision App");

    ESP_ERROR_CHECK(nvs_flash_init());

    load_credentials();

    wifi_init();

    ble_init();
}