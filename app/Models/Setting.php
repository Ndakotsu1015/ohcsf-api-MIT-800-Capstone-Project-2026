<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Cache;

class Setting extends Model
{
    public const DEFAULTS = [
        'org_name' => 'Office of the Head of the Civil Service of the Federation',
        'system_name' => 'Digital Employee Deployment and Redeployment Management System',
        'signatory_name' => 'Dr. Halima B. Suleiman',
        'signatory_title' => 'Head of the Civil Service of the Federation',
        'reporting_window_days' => '14',
        'office_address' => 'Federal Secretariat Complex, Phase I, Shehu Shagari Way, Maitama, Abuja',
        'require_biometric_for_reporting' => '0',
        'allow_staff_requests' => '1',
    ];

    protected $primaryKey = 'key';

    public $incrementing = false;

    protected $keyType = 'string';

    protected $guarded = [];

    public static function values(): array
    {
        return Cache::rememberForever('settings', fn () => array_merge(self::DEFAULTS, static::pluck('value', 'key')->all()));
    }

    public static function read(string $key): ?string
    {
        return self::values()[$key] ?? null;
    }

    public static function write(array $values): void
    {
        foreach ($values as $k => $v) {
            static::updateOrCreate(['key' => $k], ['value' => $v]);
        }
        Cache::forget('settings');
    }
}
