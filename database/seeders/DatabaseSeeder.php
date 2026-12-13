<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        $this->call([
            ReferenceDataSeeder::class,
            DemoStaffSeeder::class,
            DemoDeploymentSeeder::class,
            DemoActivitySeeder::class,
        ]);
    }
}
