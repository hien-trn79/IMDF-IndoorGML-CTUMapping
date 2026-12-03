package com.example.backend_imdf_ctu.repository;

import com.example.backend_imdf_ctu.entity.NetworkNodes;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface NetworkNodesRepository extends JpaRepository<NetworkNodes, Integer> {
    @Query("SELECT n FROM NetworkNodes n JOIN FETCH n.indoorRoute r JOIN FETCH r.level WHERE r.id = :indoorRouteId")
    List<NetworkNodes> findAllByIndoorRouteId(@Param("indoorRouteId") Integer indoorRouteId);

    @Query("SELECT n FROM NetworkNodes n JOIN FETCH n.indoorRoute r JOIN FETCH r.level WHERE r.level.id = :levelId")
    List<NetworkNodes> findAllByIndoorRouteLevelId(@Param("levelId") Integer levelId);
}
