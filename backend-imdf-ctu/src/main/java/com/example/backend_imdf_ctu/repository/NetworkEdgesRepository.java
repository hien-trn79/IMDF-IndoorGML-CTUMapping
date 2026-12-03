package com.example.backend_imdf_ctu.repository;

import com.example.backend_imdf_ctu.entity.NetworkEdges;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface NetworkEdgesRepository extends JpaRepository<NetworkEdges, Integer> {

    @Query("SELECT e FROM NetworkEdges e JOIN FETCH e.source JOIN FETCH e.target JOIN FETCH e.indoorRoute r JOIN FETCH r.level WHERE r.id = :indoorRouteId")
    List<NetworkEdges> findAllByIndoorRouteId(@Param("indoorRouteId") Integer indoorRouteId);

    @Query("SELECT e FROM NetworkEdges e JOIN FETCH e.source JOIN FETCH e.target JOIN FETCH e.indoorRoute r JOIN FETCH r.level WHERE r.level.id = :levelId")
    List<NetworkEdges> findAllByIndoorRouteLevelId(@Param("levelId") Integer levelId);
}

