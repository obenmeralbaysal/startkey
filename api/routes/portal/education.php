<?php

use App\Http\Controllers\Api\V1\EducationProxyController;
use Illuminate\Support\Facades\Route;

Route::get('portal/desk/education/trainings', [EducationProxyController::class, 'indexTrainings']);
Route::post('portal/desk/education/trainings', [EducationProxyController::class, 'storeTraining']);
Route::get('portal/desk/education/trainings/{id}/participants/export', [EducationProxyController::class, 'exportParticipants'])->whereNumber('id');
Route::get('portal/desk/education/trainings/{id}/participants', [EducationProxyController::class, 'participants'])->whereNumber('id');
Route::post('portal/desk/education/trainings/{id}/participants', [EducationProxyController::class, 'storeParticipant'])->whereNumber('id');
Route::put('portal/desk/education/trainings/{id}/participants/{pid}', [EducationProxyController::class, 'updateParticipant'])->whereNumber('id')->whereNumber('pid');
Route::delete('portal/desk/education/trainings/{id}/participants/{pid}', [EducationProxyController::class, 'destroyParticipant'])->whereNumber('id')->whereNumber('pid');
Route::get('portal/desk/education/trainings/{id}', [EducationProxyController::class, 'showTraining'])->whereNumber('id');
Route::put('portal/desk/education/trainings/{id}', [EducationProxyController::class, 'updateTraining'])->whereNumber('id');
Route::delete('portal/desk/education/trainings/{id}', [EducationProxyController::class, 'destroyTraining'])->whereNumber('id');

Route::get('portal/desk/education/education-video-categories', [EducationProxyController::class, 'indexVideoCategories']);
Route::post('portal/desk/education/education-video-categories', [EducationProxyController::class, 'storeVideoCategory']);
Route::put('portal/desk/education/education-video-categories/{id}', [EducationProxyController::class, 'updateVideoCategory'])->whereNumber('id');
Route::delete('portal/desk/education/education-video-categories/{id}', [EducationProxyController::class, 'destroyVideoCategory'])->whereNumber('id');

Route::get('portal/desk/education/education-videos', [EducationProxyController::class, 'indexVideos']);
Route::post('portal/desk/education/education-videos', [EducationProxyController::class, 'storeVideo']);
Route::get('portal/desk/education/education-videos/{id}', [EducationProxyController::class, 'showVideo'])->whereNumber('id');
Route::put('portal/desk/education/education-videos/{id}', [EducationProxyController::class, 'updateVideo'])->whereNumber('id');
Route::delete('portal/desk/education/education-videos/{id}', [EducationProxyController::class, 'destroyVideo'])->whereNumber('id');

Route::get('portal/desk/education/clubs', [EducationProxyController::class, 'indexClubs']);
Route::post('portal/desk/education/clubs', [EducationProxyController::class, 'storeClub']);
Route::get('portal/desk/education/clubs/{id}/members', [EducationProxyController::class, 'members'])->whereNumber('id');
Route::post('portal/desk/education/clubs/{id}/members', [EducationProxyController::class, 'storeMember'])->whereNumber('id');
Route::delete('portal/desk/education/clubs/{id}/members/{mid}', [EducationProxyController::class, 'destroyMember'])->whereNumber('id')->whereNumber('mid');
Route::get('portal/desk/education/clubs/{id}', [EducationProxyController::class, 'showClub'])->whereNumber('id');
Route::put('portal/desk/education/clubs/{id}', [EducationProxyController::class, 'updateClub'])->whereNumber('id');
Route::delete('portal/desk/education/clubs/{id}', [EducationProxyController::class, 'destroyClub'])->whereNumber('id');

Route::get('portal/desk/education/award-categories', [EducationProxyController::class, 'indexAwardCategories']);
Route::post('portal/desk/education/award-categories', [EducationProxyController::class, 'storeAwardCategory']);
Route::put('portal/desk/education/award-categories/{id}', [EducationProxyController::class, 'updateAwardCategory'])->whereNumber('id');
Route::delete('portal/desk/education/award-categories/{id}', [EducationProxyController::class, 'destroyAwardCategory'])->whereNumber('id');

Route::get('portal/desk/education/awards', [EducationProxyController::class, 'indexAwards']);
Route::post('portal/desk/education/awards', [EducationProxyController::class, 'storeAward']);
Route::post('portal/desk/education/awards/{id}/grants', [EducationProxyController::class, 'storeGrant'])->whereNumber('id');
Route::get('portal/desk/education/awards/{id}/grants', [EducationProxyController::class, 'indexGrants'])->whereNumber('id');
Route::delete('portal/desk/education/awards/{id}/grants/{grant}', [EducationProxyController::class, 'destroyGrant'])->whereNumber('id')->whereNumber('grant');
Route::get('portal/desk/education/awards/{id}', [EducationProxyController::class, 'showAward'])->whereNumber('id');
Route::put('portal/desk/education/awards/{id}', [EducationProxyController::class, 'updateAward'])->whereNumber('id');
Route::delete('portal/desk/education/awards/{id}', [EducationProxyController::class, 'destroyAward'])->whereNumber('id');

Route::get('portal/desk/education/ranking-titles', [EducationProxyController::class, 'indexRankings']);
Route::post('portal/desk/education/ranking-titles', [EducationProxyController::class, 'storeRanking']);
Route::get('portal/desk/education/ranking-titles/{id}', [EducationProxyController::class, 'showRanking'])->whereNumber('id');
Route::put('portal/desk/education/ranking-titles/{id}', [EducationProxyController::class, 'updateRanking'])->whereNumber('id');
Route::delete('portal/desk/education/ranking-titles/{id}', [EducationProxyController::class, 'destroyRanking'])->whereNumber('id');
