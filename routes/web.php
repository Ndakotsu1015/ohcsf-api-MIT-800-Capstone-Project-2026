<?php

use Illuminate\Support\Facades\Route;

Route::get('/', fn () => response()->json([
    'name' => config('app.name'),
    'api' => url('/api'),
    'frontend' => 'Run the Angular app in /frontend (npm start) and open http://localhost:4200',
]));
